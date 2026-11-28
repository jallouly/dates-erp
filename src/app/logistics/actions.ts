"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/lib/db";
import { requireSession } from "@/lib/auth";
import { requireAccess, canActDirectly } from "@/lib/permissions";
import { applyMovement, adjustReserved, type ItemRef } from "@/lib/stock";
import { logAudit } from "@/lib/audit";
import { parseRows, withError } from "@/lib/forms";

function requireLogisticsWrite(role: Parameters<typeof requireAccess>[0]) {
  if (!canActDirectly(requireAccess(role, "deliveriesTransfers"))) {
    throw new Error("No permission for deliveries/transfers.");
  }
}

function lineRef(line: { kind: string; productModelId: string | null; sortedTypeId: string | null }): ItemRef {
  return line.kind === "FINISHED"
    ? { itemKind: "FINISHED", productModelId: line.productModelId }
    : { itemKind: "SORTED", sortedTypeId: line.sortedTypeId };
}

// --- Delivery confirmation (spec 5.5) -----------------------------------
// Form fields: alloc.<saleLineId>.<batchId> = quantity taken from that batch.

export async function confirmDelivery(saleId: string, formData: FormData) {
  const session = await requireSession();
  requireLogisticsWrite(session.role);

  let errMsg: string | null = null;
  try {
    await db.$transaction(async (tx) => {
      const sale = await tx.sale.findUniqueOrThrow({
        where: { id: saleId },
        include: { lines: true },
      });
      if (sale.status !== "RESERVED") throw new Error("Sale is not awaiting delivery.");

      const delivery = await tx.delivery.create({
        data: {
          saleId: sale.id,
          locationId: sale.locationId,
          deliveredByUserId: session.userId,
        },
      });

      for (const line of sale.lines) {
        const allocs: { batchId: string; quantity: number }[] = [];
        for (const [key, value] of formData.entries()) {
          const m = key.match(new RegExp(`^alloc\\.${line.id}\\.(.+)$`));
          if (!m || typeof value !== "string" || value.trim() === "") continue;
          const qty = Number(value);
          if (Number.isNaN(qty) || qty < 0) throw new Error("Invalid batch quantity.");
          if (qty > 0) allocs.push({ batchId: m[1], quantity: qty });
        }
        const total = allocs.reduce((s, a) => s + a.quantity, 0);
        if (Math.abs(total - line.quantity) > 1e-9) {
          throw new Error(
            `Batch quantities for a line total ${total}, but the line quantity is ${line.quantity}.`
          );
        }

        for (const a of allocs) {
          await tx.deliveryLine.create({
            data: {
              deliveryId: delivery.id,
              saleLineId: line.id,
              batchId: a.batchId,
              quantity: a.quantity,
            },
          });
          // This is the moment stock actually leaves the system (spec 5.5).
          await applyMovement(tx, {
            ...lineRef(line),
            locationId: sale.locationId,
            batchId: a.batchId,
            qtyDelta: -a.quantity,
            reason: "DELIVERY_DEDUCT",
            sourceDocType: "Delivery",
            sourceDocId: delivery.id,
            userId: session.userId,
          });
        }
        // Release the item+location reservation made at sale time.
        await adjustReserved(tx, lineRef(line), sale.locationId, -line.quantity, {
          reason: "SALE_RELEASE",
          sourceDocType: "Delivery",
          sourceDocId: delivery.id,
          userId: session.userId,
        });
      }

      await tx.sale.update({
        where: { id: sale.id },
        data: { status: "DELIVERED", deliveredAt: new Date() },
      });
      await logAudit(tx, {
        userId: session.userId,
        action: "CONFIRM_DELIVERY",
        entityType: "Sale",
        entityId: sale.id,
        before: { status: "RESERVED" },
        after: { status: "DELIVERED", deliveryId: delivery.id },
      });
    });
  } catch (err) {
    errMsg = err instanceof Error ? err.message : "Failed to confirm delivery.";
  }

  if (errMsg) redirect(withError(`/logistics/deliver/${saleId}`, errMsg));
  revalidatePath("/logistics");
  revalidatePath("/sales");
  redirect("/logistics");
}

// --- Reserved quantity change (v2, Logistics -> Super approval) -----------

export async function requestReservedQtyChange(saleLineId: string, formData: FormData) {
  const session = await requireSession();
  requireLogisticsWrite(session.role);

  let errMsg: string | null = null;
  try {
    const newQuantity = z.coerce.number().positive().parse(formData.get("newQuantity"));

    const line = await db.saleLine.findUniqueOrThrow({
      where: { id: saleLineId },
      include: { sale: true },
    });
    if (line.sale.status !== "RESERVED") {
      throw new Error("Only reserved sale lines can have their reserved quantity changed.");
    }
    if (Math.abs(newQuantity - line.quantity) < 1e-9) {
      throw new Error("New quantity is the same as the current quantity.");
    }
    const pending = await db.approvalRequest.findFirst({
      where: { kind: "RESERVED_QTY_CHANGE", entityId: saleLineId, status: "PENDING" },
    });
    if (pending) throw new Error("A reserved-quantity change is already pending for this line.");

    await db.$transaction(async (tx) => {
      await tx.approvalRequest.create({
        data: {
          kind: "RESERVED_QTY_CHANGE",
          entityType: "SaleLine",
          entityId: saleLineId,
          requestedById: session.userId,
          beforeJson: JSON.stringify({ quantity: line.quantity }),
          afterJson: JSON.stringify({
            saleLineId,
            quantity: newQuantity,
            ...lineRef(line),
            locationId: line.sale.locationId,
          }),
        },
      });
      await logAudit(tx, {
        userId: session.userId,
        action: "REQUEST_RESERVED_QTY_CHANGE",
        entityType: "SaleLine",
        entityId: saleLineId,
        before: { quantity: line.quantity },
        after: { quantity: newQuantity },
      });
    });
  } catch (err) {
    errMsg = err instanceof Error ? err.message : "Failed to request reserved quantity change.";
  }

  if (errMsg) redirect(withError("/logistics", errMsg));
  revalidatePath("/logistics");
}

// --- Transfers (two-step, spec 5.5) --------------------------------------
// Each line references a Stock row id (item + location + batch in one pick).

const transferLineSchema = z.object({
  stockRowId: z.string().min(1),
  quantity: z.coerce.number().positive(),
});

export async function createTransfer(formData: FormData) {
  const session = await requireSession();
  requireLogisticsWrite(session.role);

  let errMsg: string | null = null;
  try {
    const toLocationId = z.string().min(1).parse(formData.get("toLocationId"));
    const lines = parseRows(formData, "lines")
      .filter((r) => r.stockRowId && r.quantity)
      .map((r) => transferLineSchema.parse(r));
    if (lines.length === 0) throw new Error("At least one transfer line is required.");

    await db.$transaction(async (tx) => {
      const stockRows = await Promise.all(
        lines.map((l) => tx.stock.findUniqueOrThrow({ where: { id: l.stockRowId } }))
      );
      const fromLocationId = stockRows[0].locationId;
      if (stockRows.some((s) => s.locationId !== fromLocationId)) {
        throw new Error("All transfer lines must come from the same location.");
      }
      if (fromLocationId === toLocationId) {
        throw new Error("Source and destination are the same location.");
      }

      const transfer = await tx.transfer.create({
        data: {
          fromLocationId,
          toLocationId,
          createdByUserId: session.userId,
        },
      });

      for (let i = 0; i < lines.length; i++) {
        const s = stockRows[i];
        const ref: ItemRef = {
          itemKind: s.itemKind as ItemRef["itemKind"],
          rawTypeId: s.rawTypeId,
          sortedTypeId: s.sortedTypeId,
          productModelId: s.productModelId,
          materialId: s.materialId,
        };
        await tx.transferLine.create({
          data: {
            transferId: transfer.id,
            itemKind: s.itemKind,
            rawTypeId: s.rawTypeId,
            sortedTypeId: s.sortedTypeId,
            productModelId: s.productModelId,
            materialId: s.materialId,
            batchId: s.batchId,
            quantitySent: lines[i].quantity,
          },
        });
        // Stock leaves the source and sits in transit on the transfer record.
        await applyMovement(tx, {
          ...ref,
          locationId: fromLocationId,
          batchId: s.batchId,
          qtyDelta: -lines[i].quantity,
          reason: "TRANSFER_OUT",
          sourceDocType: "Transfer",
          sourceDocId: transfer.id,
          userId: session.userId,
        });
      }

      await logAudit(tx, {
        userId: session.userId,
        action: "CREATE",
        entityType: "Transfer",
        entityId: transfer.id,
        after: { fromLocationId, toLocationId, lines },
      });
    });
  } catch (err) {
    errMsg = err instanceof Error ? err.message : "Failed to create transfer.";
  }

  if (errMsg) redirect(withError("/logistics/transfers/new", errMsg));
  revalidatePath("/logistics");
  redirect("/logistics");
}

// Form fields: received.<transferLineId> = quantity actually received.
export async function confirmTransfer(transferId: string, formData: FormData) {
  const session = await requireSession();
  requireLogisticsWrite(session.role);

  let errMsg: string | null = null;
  try {
    await db.$transaction(async (tx) => {
      const transfer = await tx.transfer.findUniqueOrThrow({
        where: { id: transferId },
        include: { lines: true },
      });
      if (transfer.status !== "IN_TRANSIT") throw new Error("Transfer already received.");

      for (const line of transfer.lines) {
        const raw = formData.get(`received.${line.id}`);
        const received = raw === null || raw === "" ? line.quantitySent : Number(raw);
        if (Number.isNaN(received) || received < 0 || received > line.quantitySent) {
          throw new Error("Received quantity must be between 0 and the sent quantity.");
        }
        const ref: ItemRef = {
          itemKind: line.itemKind as ItemRef["itemKind"],
          rawTypeId: line.rawTypeId,
          sortedTypeId: line.sortedTypeId,
          productModelId: line.productModelId,
          materialId: line.materialId,
        };
        await tx.transferLine.update({
          where: { id: line.id },
          data: { quantityReceived: received },
        });
        if (received > 0) {
          await applyMovement(tx, {
            ...ref,
            locationId: transfer.toLocationId,
            batchId: line.batchId,
            qtyDelta: received,
            reason: "TRANSFER_IN",
            sourceDocType: "Transfer",
            sourceDocId: transfer.id,
            userId: session.userId,
          });
        }
        // Spec 5.5: any shortfall becomes a pending adjustment for Super office
        // with the transfer referenced, so losses in transit are visible.
        const shortfall = line.quantitySent - received;
        if (shortfall > 1e-9) {
          const adjustment = await tx.adjustment.create({
            data: {
              transferId: transfer.id,
              itemKind: line.itemKind,
              rawTypeId: line.rawTypeId,
              sortedTypeId: line.sortedTypeId,
              productModelId: line.productModelId,
              materialId: line.materialId,
              batchId: line.batchId,
              locationId: transfer.toLocationId,
              qtyDelta: -shortfall,
              reason: "Transfer shortfall (lost in transit)",
            },
          });
          await tx.approvalRequest.create({
            data: {
              kind: "TRANSFER_SHORTFALL",
              entityType: "Adjustment",
              entityId: adjustment.id,
              adjustmentId: adjustment.id,
              requestedById: session.userId,
              afterJson: JSON.stringify({
                transferId: transfer.id,
                shortfall,
                itemKind: line.itemKind,
              }),
            },
          });
        }
      }

      await tx.transfer.update({
        where: { id: transferId },
        data: {
          status: "RECEIVED",
          confirmedByUserId: session.userId,
          confirmedAt: new Date(),
        },
      });
      await logAudit(tx, {
        userId: session.userId,
        action: "CONFIRM_TRANSFER",
        entityType: "Transfer",
        entityId: transferId,
        after: { status: "RECEIVED" },
      });
    });
  } catch (err) {
    errMsg = err instanceof Error ? err.message : "Failed to confirm transfer.";
  }

  if (errMsg) redirect(withError("/logistics", errMsg));
  revalidatePath("/logistics");
  redirect("/logistics");
}
