"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/lib/db";
import { requireSession } from "@/lib/auth";
import { requireAccess, canActDirectly } from "@/lib/permissions";
import { applyMovement, fefoBatches, allocateFefo, type ItemRef } from "@/lib/stock";
import { nextBatchCode, addMonths } from "@/lib/batch";
import { logAudit } from "@/lib/audit";
import { parseRows, withError } from "@/lib/forms";

const entrySchema = z.object({
  productModelId: z.string().min(1),
  sortedTypeId: z.string().min(1),
  locationId: z.string().min(1),
  cartonsUsed: z.coerce.number().positive(),
  masterCartonsProduced: z.coerce.number().positive(),
  productionDate: z.coerce.date(),
  expiryDate: z.union([z.coerce.date(), z.literal("")]).optional(),
});
const damagedSchema = z.object({
  materialId: z.string().min(1),
  quantity: z.coerce.number().positive(),
});

export async function createPackingEntry(formData: FormData) {
  const session = await requireSession();
  if (!canActDirectly(requireAccess(session.role, "packingEntries"))) {
    throw new Error("No permission to create packing entries.");
  }

  let errMsg: string | null = null;
  try {
    const p = entrySchema.parse({
      productModelId: formData.get("productModelId"),
      sortedTypeId: formData.get("sortedTypeId"),
      locationId: formData.get("locationId"),
      cartonsUsed: formData.get("cartonsUsed"),
      masterCartonsProduced: formData.get("masterCartonsProduced"),
      productionDate: formData.get("productionDate"),
      expiryDate: formData.get("expiryDate") ?? undefined,
    });
    const damaged = parseRows(formData, "damaged")
      .filter((r) => r.materialId && r.quantity)
      .map((r) => damagedSchema.parse(r));

    await db.$transaction(async (tx) => {
      const model = await tx.productModel.findUniqueOrThrow({
        where: { id: p.productModelId },
        include: { bomLines: true, boxSize: true },
      });
      // Which grade this run consumes — chosen by the packer, not fixed by
      // the catalog item (the same finished product can be packed from
      // whichever grade is in stock).
      const sortedType = await tx.sortedType.findUniqueOrThrow({ where: { id: p.sortedTypeId } });

      // v2: consume from combined sorted stock, FEFO-ordered, instead of a
      // single manually-picked batch — closes the gap where the same sorted
      // type split across batches forced multiple packing entries.
      const sortedRef: ItemRef = { itemKind: "SORTED", sortedTypeId: sortedType.id };
      const available = await fefoBatches(tx, sortedRef, p.locationId);
      const picks = allocateFefo(available, p.cartonsUsed); // throws if not enough on hand

      const packetsProduced = p.masterCartonsProduced * model.boxSize.boxesPerMasterCarton;

      // Spec 5.3: date waste = (cartons used × sorted-type carton weight) −
      // (MCs × boxes/MC × box kg); negative blocked.
      // v2 4D: this is also the over-production guard — finished output can
      // never exceed the sorted input, whether from one batch or several.
      const inputKg = p.cartonsUsed * sortedType.cartonWeightKg;
      const outputKg = p.masterCartonsProduced * model.boxSize.boxesPerMasterCarton * model.boxSize.netWeightPerBoxKg;
      const wasteKg = inputKg - outputKg;
      if (wasteKg < 0) {
        throw new Error(
          `Output (${outputKg.toFixed(1)} kg) exceeds sorted input (${inputKg.toFixed(1)} kg) — check quantities.`
        );
      }
      const settings = await tx.settings.findUniqueOrThrow({ where: { id: 1 } });
      const wasteFlagged =
        settings.packingWasteThresholdKg > 0 && wasteKg > settings.packingWasteThresholdKg;

      const expiry =
        p.expiryDate instanceof Date
          ? p.expiryDate
          : addMonths(p.productionDate, model.boxSize.shelfLifeMonths);

      const code = await nextBatchCode(tx, "FINISHED", p.productionDate);
      const finBatch = await tx.batch.create({
        data: {
          code,
          kind: "FINISHED",
          productModelId: model.id,
          locationId: p.locationId,
          productionDate: p.productionDate,
          expiryDate: expiry,
        },
      });

      const entry = await tx.packingEntry.create({
        data: {
          locationId: p.locationId,
          productModelId: model.id,
          sortedTypeId: sortedType.id,
          cartonsUsed: p.cartonsUsed,
          masterCartonsProduced: p.masterCartonsProduced,
          // v2: real Finished Goods unit — Stock/Sales/Delivery all
          // transact FINISHED quantities in packets as of this phase.
          packetsProduced,
          productionDate: p.productionDate,
          finishedBatchId: finBatch.id,
          wasteKg,
          wasteFlagged,
          createdByUserId: session.userId,
        },
      });

      // One traceability edge + consumption record per batch drawn from,
      // and one stock-deduct movement per batch (each batch's own onHand).
      for (const pick of picks) {
        await tx.batchLink.create({
          data: { parentBatchId: pick.batchId, childBatchId: finBatch.id },
        });
        await tx.packingEntrySortedBatch.create({
          data: { packingEntryId: entry.id, sortedBatchId: pick.batchId, cartons: pick.quantity },
        });
        await applyMovement(tx, {
          itemKind: "SORTED",
          sortedTypeId: sortedType.id,
          locationId: p.locationId,
          batchId: pick.batchId,
          qtyDelta: -pick.quantity,
          reason: "PACKING_IN",
          sourceDocType: "PackingEntry",
          sourceDocId: entry.id,
          userId: session.userId,
        });
      }

      await applyMovement(tx, {
        itemKind: "FINISHED",
        productModelId: model.id,
        locationId: p.locationId,
        batchId: finBatch.id,
        qtyDelta: packetsProduced,
        reason: "PACKING_OUT",
        sourceDocType: "PackingEntry",
        sourceDocId: entry.id,
        userId: session.userId,
      });

      // Materials auto-deduction per BOM line (spec 5.3).
      for (const line of model.bomLines) {
        const qty =
          line.basis === "PER_BOX"
            ? p.masterCartonsProduced * model.boxSize.boxesPerMasterCarton * line.quantity
            : p.masterCartonsProduced * line.quantity;
        if (qty <= 0) continue;
        await applyMovement(tx, {
          itemKind: "PACKING_MATERIAL",
          materialId: line.materialId,
          locationId: p.locationId,
          qtyDelta: -qty,
          reason: "PACKING_MATERIAL_DEDUCT",
          sourceDocType: "PackingEntry",
          sourceDocId: entry.id,
          userId: session.userId,
        });
      }

      // Damaged materials on top of the BOM.
      for (const d of damaged) {
        await tx.packingDamaged.create({
          data: { packingEntryId: entry.id, materialId: d.materialId, quantity: d.quantity },
        });
        await applyMovement(tx, {
          itemKind: "PACKING_MATERIAL",
          materialId: d.materialId,
          locationId: p.locationId,
          qtyDelta: -d.quantity,
          reason: "PACKING_DAMAGED",
          sourceDocType: "PackingEntry",
          sourceDocId: entry.id,
          userId: session.userId,
        });
      }

      await logAudit(tx, {
        userId: session.userId,
        action: "CREATE",
        entityType: "PackingEntry",
        entityId: entry.id,
        after: { ...p, picks, packetsProduced, damaged, wasteKg, wasteFlagged, batchCode: code },
      });
    });
  } catch (err) {
    errMsg = err instanceof Error ? err.message : "Failed to create packing entry.";
  }

  if (errMsg) redirect(withError("/packing/new", errMsg));
  revalidatePath("/packing");
  redirect("/packing");
}
