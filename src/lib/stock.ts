import type { Prisma } from "@prisma/client";
import type { StockItemKind, StockMovementReason } from "./enums";

// The stock engine. Stock is never edited directly (spec section 3): every
// change goes through applyMovement, which writes an immutable StockMovement
// row and bumps the running total on the matching Stock row.
//
// Reservations (sales) live on the batch-null Stock row for the item at a
// location: `reserved` is item+location scoped (spec default 4 — exact batches
// are picked by Logistics at delivery). Available = Σ onHand − Σ reserved
// across all rows for the item at that location.

export type Tx = Prisma.TransactionClient;

export interface ItemRef {
  itemKind: StockItemKind;
  rawTypeId?: string | null;
  sortedTypeId?: string | null;
  productModelId?: string | null;
  materialId?: string | null;
}

export function refCols(ref: ItemRef) {
  return {
    itemKind: ref.itemKind,
    rawTypeId: ref.rawTypeId ?? null,
    sortedTypeId: ref.sortedTypeId ?? null,
    productModelId: ref.productModelId ?? null,
    materialId: ref.materialId ?? null,
  };
}

async function findStockRow(tx: Tx, ref: ItemRef, locationId: string, batchId: string | null) {
  // SQLite treats NULLs as distinct in unique indexes, so upsert on the
  // compound unique can't match rows with null refs — find-then-write instead
  // (safe: all writes happen inside interactive transactions).
  return tx.stock.findFirst({
    where: { ...refCols(ref), locationId, batchId },
  });
}

async function getOrCreateStockRow(tx: Tx, ref: ItemRef, locationId: string, batchId: string | null) {
  const existing = await findStockRow(tx, ref, locationId, batchId);
  if (existing) return existing;
  return tx.stock.create({
    data: { ...refCols(ref), locationId, batchId },
  });
}

export interface MovementArgs extends ItemRef {
  locationId: string;
  batchId?: string | null;
  qtyDelta: number;
  reason: StockMovementReason;
  sourceDocType: string;
  sourceDocId: string;
  userId: string;
  note?: string;
}

/** Change on-hand stock and record the movement. Blocks negative stock. */
export async function applyMovement(tx: Tx, args: MovementArgs) {
  const batchId = args.batchId ?? null;
  const row = await getOrCreateStockRow(tx, args, args.locationId, batchId);

  const newOnHand = row.onHand + args.qtyDelta;
  if (newOnHand < -1e-9) {
    throw new Error(
      `Insufficient stock: movement of ${args.qtyDelta} would leave ${newOnHand.toFixed(2)} on hand.`
    );
  }

  await tx.stock.update({ where: { id: row.id }, data: { onHand: newOnHand } });
  await tx.stockMovement.create({
    data: {
      ...refCols(args),
      locationId: args.locationId,
      batchId,
      qtyDelta: args.qtyDelta,
      reason: args.reason,
      sourceDocType: args.sourceDocType,
      sourceDocId: args.sourceDocId,
      createdByUserId: args.userId,
      note: args.note ?? null,
    },
  });
}

/** Adjust the item+location reservation (sales). Positive = reserve, negative = release. */
export async function adjustReserved(
  tx: Tx,
  ref: ItemRef,
  locationId: string,
  delta: number,
  source: { reason: StockMovementReason; sourceDocType: string; sourceDocId: string; userId: string }
) {
  const row = await getOrCreateStockRow(tx, ref, locationId, null);
  const newReserved = row.reserved + delta;
  if (newReserved < -1e-9) {
    throw new Error("Reservation release exceeds reserved quantity.");
  }
  if (delta > 0) {
    const available = await availableQty(tx, ref, locationId);
    if (available < delta - 1e-9) {
      throw new Error(`Only ${available} available at this location — cannot reserve ${delta}.`);
    }
  }
  await tx.stock.update({ where: { id: row.id }, data: { reserved: newReserved } });
  // Logged for the audit trail; reservation rows don't change onHand, so
  // on-hand reconstruction from the ledger ignores reserve/release reasons.
  await tx.stockMovement.create({
    data: {
      ...refCols(ref),
      locationId,
      batchId: null,
      qtyDelta: delta,
      reason: source.reason,
      sourceDocType: source.sourceDocType,
      sourceDocId: source.sourceDocId,
      createdByUserId: source.userId,
    },
  });
}

/** Total available (Σ onHand − Σ reserved) for an item at a location. */
export async function availableQty(tx: Tx, ref: ItemRef, locationId: string): Promise<number> {
  const rows = await tx.stock.findMany({ where: { ...refCols(ref), locationId } });
  return rows.reduce((sum, r) => sum + r.onHand - r.reserved, 0);
}

export interface BatchAvailability {
  batchId: string;
  code: string;
  expiryDate: Date | null;
  receiveDate: Date | null;
  createdAt: Date;
  onHand: number;
}

/**
 * FEFO: batches of an item at a location with stock, earliest expiry first,
 * then oldest first (spec section 4).
 */
export async function fefoBatches(tx: Tx, ref: ItemRef, locationId: string): Promise<BatchAvailability[]> {
  const rows = await tx.stock.findMany({
    where: { ...refCols(ref), locationId, batchId: { not: null }, onHand: { gt: 0 } },
    include: { batch: true },
  });
  const out = rows
    .filter((r) => r.batch)
    .map((r) => ({
      batchId: r.batch!.id,
      code: r.batch!.code,
      expiryDate: r.batch!.expiryDate,
      receiveDate: r.batch!.receiveDate,
      createdAt: r.batch!.createdAt,
      onHand: r.onHand,
    }));
  out.sort((a, b) => {
    const ax = a.expiryDate?.getTime() ?? Infinity;
    const bx = b.expiryDate?.getTime() ?? Infinity;
    if (ax !== bx) return ax - bx;
    return a.createdAt.getTime() - b.createdAt.getTime();
  });
  return out;
}

/** Auto-allocate a quantity across FEFO batches. Throws if not enough on hand. */
export function allocateFefo(batches: BatchAvailability[], quantity: number) {
  const picks: { batchId: string; code: string; quantity: number }[] = [];
  let remaining = quantity;
  for (const b of batches) {
    if (remaining <= 1e-9) break;
    const take = Math.min(b.onHand, remaining);
    picks.push({ batchId: b.batchId, code: b.code, quantity: take });
    remaining -= take;
  }
  if (remaining > 1e-9) {
    throw new Error(`Not enough batch stock to allocate ${quantity} (short by ${remaining.toFixed(2)}).`);
  }
  return picks;
}

/** Human label for the item on a stock/movement row (with relations included). */
export function itemLabel(row: {
  itemKind: string;
  rawType?: { name: string } | null;
  sortedType?: { name: string } | null;
  productModel?: { name: string } | null;
  material?: { name: string } | null;
}): string {
  return (
    row.rawType?.name ??
    row.sortedType?.name ??
    row.productModel?.name ??
    row.material?.name ??
    row.itemKind
  );
}

// Which stock families each access level sees (spec section 1, "Stock" row,
// as amended by the v2 change request — see permissions.ts for the level
// strings these must match). Shared by the Stock page and Stock Counts, so
// there's a single source of truth instead of two copies drifting apart.
export function familiesFor(level: string): StockItemKind[] {
  switch (level) {
    case "view-raw-sorted-consumables":
      return ["RAW", "SORTED", "CONSUMABLE"];
    case "view-sorted-materials-consumables":
      return ["SORTED", "PACKING_MATERIAL", "CONSUMABLE"];
    case "view-raw-sorted-finished-consumables":
      return ["RAW", "SORTED", "FINISHED", "CONSUMABLE"];
    default:
      return ["RAW", "SORTED", "FINISHED", "PACKING_MATERIAL", "CONSUMABLE"];
  }
}

export const ITEM_KIND_LABELS: Record<StockItemKind, string> = {
  RAW: "Raw dates (cartons)",
  SORTED: "Sorted dates (cartons)",
  FINISHED: "Finished goods (packets)",
  PACKING_MATERIAL: "Packing materials (pieces)",
  CONSUMABLE: "Consumables (pieces)",
};
