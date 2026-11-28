"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/lib/db";
import { requireSession } from "@/lib/auth";
import { requireAccess, canActDirectly } from "@/lib/permissions";
import { applyMovement } from "@/lib/stock";
import { nextBatchCode } from "@/lib/batch";
import { logAudit } from "@/lib/audit";
import { parseRows, withError } from "@/lib/forms";

const entrySchema = z.object({
  rawBatchId: z.string().min(1),
  cartonsTaken: z.coerce.number().positive(),
});
const outputSchema = z.object({
  sortedTypeId: z.string().min(1),
  cartons: z.coerce.number().positive(),
});
// v2: which employees sorted, and how many cartons each — a productivity
// record, doesn't have to sum to cartonsTaken (a supervisor might not log
// everyone, or might round).
const workerRowSchema = z.object({
  workerId: z.string().min(1),
  cartons: z.coerce.number().positive(),
});

export async function createSortingEntry(formData: FormData) {
  const session = await requireSession();
  if (!canActDirectly(requireAccess(session.role, "sortingEntries"))) {
    throw new Error("No permission to create sorting entries.");
  }

  let errMsg: string | null = null;
  try {
    const head = entrySchema.parse({
      rawBatchId: formData.get("rawBatchId"),
      cartonsTaken: formData.get("cartonsTaken"),
    });
    const outputs = parseRows(formData, "outputs").map((r) => outputSchema.parse(r));
    if (outputs.length === 0) throw new Error("At least one sorted output row is required.");
    const workerRows = parseRows(formData, "workers")
      .filter((r) => r.workerId && r.cartons)
      .map((r) => workerRowSchema.parse(r));

    await db.$transaction(async (tx) => {
      const rawBatch = await tx.batch.findUniqueOrThrow({
        where: { id: head.rawBatchId },
        include: { rawType: true },
      });
      if (rawBatch.kind !== "RAW" || !rawBatch.rawTypeId || !rawBatch.rawType) {
        throw new Error("Selected batch is not a raw batch.");
      }
      const sortedTypes = await tx.sortedType.findMany({
        where: { id: { in: outputs.map((o) => o.sortedTypeId) } },
      });
      const weightById = new Map(sortedTypes.map((s) => [s.id, s.cartonWeightKg]));

      // Spec 5.2: sorting loss = raw kg − sorted kg; negative blocked as input error.
      const rawKg = head.cartonsTaken * rawBatch.rawType.cartonWeightKg;
      const sortedKg = outputs.reduce((s, o) => s + o.cartons * (weightById.get(o.sortedTypeId) ?? 0), 0);
      const lossKg = rawKg - sortedKg;
      if (lossKg < 0) {
        throw new Error(
          `Outputs (${sortedKg} kg) exceed raw input (${rawKg} kg) — check the carton counts.`
        );
      }
      const yieldPct = rawKg > 0 ? (sortedKg / rawKg) * 100 : 0;

      const entry = await tx.sortingEntry.create({
        data: {
          locationId: rawBatch.locationId,
          rawTypeId: rawBatch.rawTypeId,
          rawBatchId: rawBatch.id,
          cartonsTaken: head.cartonsTaken,
          lossKg,
          yieldPct,
          createdByUserId: session.userId,
        },
      });

      for (const w of workerRows) {
        await tx.sortingEntryWorker.create({
          data: { sortingEntryId: entry.id, workerId: w.workerId, cartons: w.cartons },
        });
      }

      // Raw stock down (blocks if the batch doesn't have enough on hand).
      await applyMovement(tx, {
        itemKind: "RAW",
        rawTypeId: rawBatch.rawTypeId,
        locationId: rawBatch.locationId,
        batchId: rawBatch.id,
        qtyDelta: -head.cartonsTaken,
        reason: "SORTING_IN",
        sourceDocType: "SortingEntry",
        sourceDocId: entry.id,
        userId: session.userId,
      });

      // One SRT batch per output type, linked back to the raw batch (spec 4).
      for (const out of outputs) {
        const code = await nextBatchCode(tx, "SORTED");
        const srtBatch = await tx.batch.create({
          data: {
            code,
            kind: "SORTED",
            sortedTypeId: out.sortedTypeId,
            locationId: rawBatch.locationId,
          },
        });
        await tx.batchLink.create({
          data: { parentBatchId: rawBatch.id, childBatchId: srtBatch.id },
        });
        await tx.sortingOutput.create({
          data: {
            sortingEntryId: entry.id,
            sortedTypeId: out.sortedTypeId,
            cartons: out.cartons,
            sortedBatchId: srtBatch.id,
          },
        });
        await applyMovement(tx, {
          itemKind: "SORTED",
          sortedTypeId: out.sortedTypeId,
          locationId: rawBatch.locationId,
          batchId: srtBatch.id,
          qtyDelta: out.cartons,
          reason: "SORTING_OUT",
          sourceDocType: "SortingEntry",
          sourceDocId: entry.id,
          userId: session.userId,
        });
      }

      await logAudit(tx, {
        userId: session.userId,
        action: "CREATE",
        entityType: "SortingEntry",
        entityId: entry.id,
        after: { ...head, outputs, workerRows, lossKg, yieldPct },
      });
    });
  } catch (err) {
    errMsg = err instanceof Error ? err.message : "Failed to create sorting entry.";
  }

  if (errMsg) redirect(withError("/sorting/new", errMsg));
  revalidatePath("/sorting");
  redirect("/sorting");
}
