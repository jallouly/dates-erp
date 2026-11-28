"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/lib/db";
import { requireSession } from "@/lib/auth";
import { requireAccess, canActDirectly, requireOfficeOrSuper } from "@/lib/permissions";
import { logAudit } from "@/lib/audit";
import { parseRows, withError } from "@/lib/forms";

const headSchema = z.object({
  party: z.enum(["CUSTOMER", "SUPPLIER", "RETAIL"]),
  customerId: z.string().optional(),
  supplierId: z.string().optional(),
  retailerBranchId: z.string().optional(),
  // v2: Office/Super can register a new retailer/branch inline the first
  // time it's used — everyone else picks from the existing list only.
  newRetailerName: z.string().trim().optional(),
  newBranchName: z.string().trim().optional(),
  relatedSaleId: z.string().optional(),
  returnDate: z.coerce.date(),
  reason: z.string().trim().min(1),
  action: z.enum(["RESTOCK", "WRITE_OFF"]),
  restockLocationId: z.string().optional(),
});
// Item encodes family: RAW:/SRT:/FIN:/MAT:<id>. Batch code is optional text.
const lineSchema = z.object({
  item: z.string().regex(/^(RAW|SRT|FIN|MAT):.+$/),
  quantity: z.coerce.number().positive(),
  batchCode: z.string().trim().optional(),
});

// MAT resolves at line-processing time via the Material's own `kind`
// (PACKING_MATERIAL or CONSUMABLE, v2 split) rather than a fixed mapping.
const ITEM_PREFIX_TO_KIND = { RAW: "RAW", SRT: "SORTED", FIN: "FINISHED" } as const;

export async function createReturn(formData: FormData) {
  const session = await requireSession();
  // Office's one write ability (spec 5.6); Super can too.
  if (!canActDirectly(requireAccess(session.role, "returns"))) {
    throw new Error("No permission to create returns.");
  }

  let errMsg: string | null = null;
  try {
    const head = headSchema.parse({
      party: formData.get("party"),
      customerId: formData.get("customerId") || undefined,
      supplierId: formData.get("supplierId") || undefined,
      retailerBranchId: formData.get("retailerBranchId") || undefined,
      newRetailerName: formData.get("newRetailerName") || undefined,
      newBranchName: formData.get("newBranchName") || undefined,
      relatedSaleId: formData.get("relatedSaleId") || undefined,
      returnDate: formData.get("returnDate"),
      reason: formData.get("reason"),
      action: formData.get("action"),
      restockLocationId: formData.get("restockLocationId") || undefined,
    });
    const lines = parseRows(formData, "lines")
      .filter((r) => r.item && r.quantity)
      .map((r) => lineSchema.parse(r));
    if (lines.length === 0) throw new Error("At least one return line is required.");
    if (head.party === "CUSTOMER" && !head.customerId) throw new Error("Pick the customer.");
    if (head.party === "SUPPLIER" && !head.supplierId) throw new Error("Pick the supplier.");
    if (head.party === "RETAIL" && head.retailerBranchId && (head.newRetailerName || head.newBranchName)) {
      throw new Error("Pick an existing retail branch OR name a new one, not both.");
    }
    if (head.party === "RETAIL" && !head.retailerBranchId && !(head.newRetailerName && head.newBranchName)) {
      throw new Error("Pick a retail branch, or name a new retailer and branch.");
    }
    if (head.party === "RETAIL" && !head.retailerBranchId) {
      requireOfficeOrSuper(session.role);
    }
    // The location is where restocked goods land — or where supplier-return
    // goods leave from — so it's required unless writing off a customer return.
    const needsLocation = head.party === "SUPPLIER" || head.action === "RESTOCK";
    if (needsLocation && !head.restockLocationId) throw new Error("Pick the location.");

    await db.$transaction(async (tx) => {
      let retailerBranchId = head.retailerBranchId || null;
      if (head.party === "RETAIL" && !retailerBranchId) {
        // Reuse an existing retailer with this name instead of erroring —
        // someone re-typing "Carrefour" instead of picking it from the
        // dropdown almost certainly means the same retailer, and a branch
        // name only needs to be unique within its retailer anyway.
        const retailer = await tx.retailer.upsert({
          where: { name: head.newRetailerName! },
          update: {},
          create: { name: head.newRetailerName! },
        });
        const branch = await tx.retailerBranch.upsert({
          where: { retailerId_name: { retailerId: retailer.id, name: head.newBranchName! } },
          update: {},
          create: { retailerId: retailer.id, name: head.newBranchName! },
        });
        retailerBranchId = branch.id;
      }

      const ret = await tx.return.create({
        data: {
          party: head.party,
          customerId: head.party === "CUSTOMER" ? head.customerId : null,
          supplierId: head.party === "SUPPLIER" ? head.supplierId : null,
          retailerBranchId: head.party === "RETAIL" ? retailerBranchId : null,
          relatedSaleId: head.relatedSaleId || null,
          returnDate: head.returnDate,
          reason: head.reason,
          action: head.action,
          restockLocationId: head.restockLocationId || null,
          createdByUserId: session.userId,
        },
      });

      for (const line of lines) {
        const [prefix, id] = line.item.split(":");
        const kind =
          prefix === "MAT"
            ? (await tx.material.findUniqueOrThrow({ where: { id } })).kind
            : ITEM_PREFIX_TO_KIND[prefix as keyof typeof ITEM_PREFIX_TO_KIND];
        let batchId: string | null = null;
        if (line.batchCode) {
          const batch = await tx.batch.findUnique({ where: { code: line.batchCode } });
          if (!batch) throw new Error(`Unknown batch code: ${line.batchCode}`);
          batchId = batch.id;
        }
        await tx.returnLine.create({
          data: {
            returnId: ret.id,
            itemKind: kind,
            rawTypeId: kind === "RAW" ? id : null,
            sortedTypeId: kind === "SORTED" ? id : null,
            productModelId: kind === "FINISHED" ? id : null,
            materialId: kind === "PACKING_MATERIAL" || kind === "CONSUMABLE" ? id : null,
            batchId,
            quantity: line.quantity,
          },
        });
      }

      // Nothing changes until Super approves (spec 5.6, 6).
      await tx.approvalRequest.create({
        data: {
          kind: "RETURN",
          entityType: "Return",
          entityId: ret.id,
          returnId: ret.id,
          requestedById: session.userId,
          afterJson: JSON.stringify({ ...head, lines }),
        },
      });
      await logAudit(tx, {
        userId: session.userId,
        action: "CREATE",
        entityType: "Return",
        entityId: ret.id,
        after: { ...head, lines },
      });
    });
  } catch (err) {
    errMsg = err instanceof Error ? err.message : "Failed to create return.";
  }

  if (errMsg) redirect(withError("/returns/new", errMsg));
  revalidatePath("/returns");
  redirect("/returns");
}
