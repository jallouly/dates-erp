"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/lib/db";
import { requireSession } from "@/lib/auth";
import { requireAccess, canActDirectly } from "@/lib/permissions";
import { logAudit } from "@/lib/audit";
import { withError } from "@/lib/forms";

const headSchema = z.object({
  locationId: z.string().min(1),
  itemKindFilter: z.string().optional(),
});

export async function submitStockCount(formData: FormData) {
  const session = await requireSession();
  if (!canActDirectly(requireAccess(session.role, "stockCounts"))) {
    throw new Error("No permission to create stock counts.");
  }

  let errMsg: string | null = null;
  try {
    const head = headSchema.parse({
      locationId: formData.get("locationId"),
      itemKindFilter: formData.get("itemKindFilter") || undefined,
    });

    await db.$transaction(async (tx) => {
      const stockRows = await tx.stock.findMany({
        where: {
          locationId: head.locationId,
          ...(head.itemKindFilter ? { itemKind: head.itemKindFilter } : {}),
        },
      });

      const count = await tx.stockCount.create({
        data: {
          locationId: head.locationId,
          itemKindFilter: head.itemKindFilter || null,
          createdByUserId: session.userId,
        },
      });

      let variances = 0;
      for (const row of stockRows) {
        const raw = formData.get(`count.${row.id}`);
        if (raw === null || raw === "") continue; // not counted
        const counted = Number(raw);
        if (Number.isNaN(counted) || counted < 0) throw new Error("Counted quantities must be ≥ 0.");
        const variance = counted - row.onHand;

        await tx.countLine.create({
          data: {
            stockCountId: count.id,
            itemKind: row.itemKind,
            rawTypeId: row.rawTypeId,
            sortedTypeId: row.sortedTypeId,
            productModelId: row.productModelId,
            materialId: row.materialId,
            batchId: row.batchId,
            countedQty: counted,
            bookQty: row.onHand,
            variance,
          },
        });

        // Spec 7: every variance becomes a pending adjustment for Super.
        if (Math.abs(variance) > 1e-9) {
          variances++;
          const adjustment = await tx.adjustment.create({
            data: {
              stockCountId: count.id,
              itemKind: row.itemKind,
              rawTypeId: row.rawTypeId,
              sortedTypeId: row.sortedTypeId,
              productModelId: row.productModelId,
              materialId: row.materialId,
              batchId: row.batchId,
              locationId: row.locationId,
              qtyDelta: variance,
              reason: `Stock count variance (book ${row.onHand}, counted ${counted})`,
            },
          });
          await tx.approvalRequest.create({
            data: {
              kind: "STOCK_ADJUSTMENT",
              entityType: "Adjustment",
              entityId: adjustment.id,
              adjustmentId: adjustment.id,
              requestedById: session.userId,
              beforeJson: JSON.stringify({ onHand: row.onHand }),
              afterJson: JSON.stringify({ counted, variance }),
            },
          });
        }
      }

      await logAudit(tx, {
        userId: session.userId,
        action: "CREATE",
        entityType: "StockCount",
        entityId: count.id,
        after: { ...head, lines: stockRows.length, variances },
      });
    });
  } catch (err) {
    errMsg = err instanceof Error ? err.message : "Failed to submit stock count.";
  }

  if (errMsg) redirect(withError("/stock-counts", errMsg));
  revalidatePath("/stock-counts");
  redirect("/stock-counts");
}
