"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/lib/db";
import { requireSession } from "@/lib/auth";
import { requireAccess, canActDirectly } from "@/lib/permissions";
import { adjustReserved } from "@/lib/stock";
import { logAudit } from "@/lib/audit";
import { parseRows, withError } from "@/lib/forms";

const saleSchema = z.object({
  customerId: z.string().min(1),
  salesmanWorkerId: z.string().optional(),
  locationId: z.string().min(1),
});
// Line item value encodes the kind: "FIN:<modelId>" or "SRT:<sortedTypeId>".
const lineSchema = z.object({
  item: z.string().regex(/^(FIN|SRT):.+$/),
  quantity: z.coerce.number().positive(),
  unitPrice: z.coerce.number().min(0),
});

export async function createSale(formData: FormData) {
  const session = await requireSession();
  if (!canActDirectly(requireAccess(session.role, "sales"))) {
    throw new Error("No permission to create sales.");
  }

  let errMsg: string | null = null;
  try {
    const head = saleSchema.parse({
      customerId: formData.get("customerId"),
      salesmanWorkerId: formData.get("salesmanWorkerId") || undefined,
      locationId: formData.get("locationId"),
    });
    const lines = parseRows(formData, "lines").map((r) => lineSchema.parse(r));
    if (lines.length === 0) throw new Error("At least one sale line is required.");

    await db.$transaction(async (tx) => {
      // v2: customers are managed via Office/Super in Catalog now — Sales
      // no longer creates them inline (see src/app/customers/).
      const sale = await tx.sale.create({
        data: {
          customerId: head.customerId,
          salesmanWorkerId: head.salesmanWorkerId || null,
          locationId: head.locationId,
          createdByUserId: session.userId,
        },
      });

      for (const line of lines) {
        const [prefix, id] = line.item.split(":");
        const isFinished = prefix === "FIN";
        await tx.saleLine.create({
          data: {
            saleId: sale.id,
            kind: isFinished ? "FINISHED" : "SORTED_BULK",
            productModelId: isFinished ? id : null,
            sortedTypeId: isFinished ? null : id,
            quantity: line.quantity,
            unitPrice: line.unitPrice,
          },
        });
        // Spec 5.4: posting reserves at item + location; batches picked at delivery.
        await adjustReserved(
          tx,
          {
            itemKind: isFinished ? "FINISHED" : "SORTED",
            productModelId: isFinished ? id : null,
            sortedTypeId: isFinished ? null : id,
          },
          head.locationId,
          line.quantity,
          {
            reason: "SALE_RESERVE",
            sourceDocType: "Sale",
            sourceDocId: sale.id,
            userId: session.userId,
          }
        );
      }

      await logAudit(tx, {
        userId: session.userId,
        action: "CREATE",
        entityType: "Sale",
        entityId: sale.id,
        after: { ...head, lines },
      });
    });
  } catch (err) {
    errMsg = err instanceof Error ? err.message : "Failed to create sale.";
  }

  if (errMsg) redirect(withError("/sales/new", errMsg));
  revalidatePath("/sales");
  redirect("/sales");
}

export async function requestCancelSale(saleId: string) {
  const session = await requireSession();
  const level = requireAccess(session.role, "sales");

  const sale = await db.sale.findUniqueOrThrow({ where: { id: saleId } });
  if (sale.status !== "RESERVED") {
    throw new Error("Only reserved sales can be cancelled.");
  }
  // The sale's creator, its assigned salesman, or Super may request
  // cancellation (v2: covers sales Office entered on a salesman's behalf);
  // Super approves it.
  const me = await db.user.findUnique({ where: { id: session.userId }, select: { workerId: true } });
  const isOwn =
    sale.createdByUserId === session.userId || (me?.workerId && sale.salesmanWorkerId === me.workerId);
  if (session.role !== "SUPER" && !isOwn) {
    throw new Error("Only the sale's creator or assigned salesman can request cancellation.");
  }
  void level;

  const existing = await db.approvalRequest.findFirst({
    where: { kind: "CANCEL_SALE", entityId: saleId, status: "PENDING" },
  });
  if (existing) throw new Error("A cancellation request is already pending.");

  await db.$transaction(async (tx) => {
    const req = await tx.approvalRequest.create({
      data: {
        kind: "CANCEL_SALE",
        entityType: "Sale",
        entityId: saleId,
        requestedById: session.userId,
        beforeJson: JSON.stringify({ status: sale.status }),
        afterJson: JSON.stringify({ status: "CANCELLED" }),
      },
    });
    await logAudit(tx, {
      userId: session.userId,
      action: "REQUEST_CANCEL",
      entityType: "Sale",
      entityId: saleId,
      after: { approvalRequestId: req.id },
    });
  });
  revalidatePath("/sales");
}
