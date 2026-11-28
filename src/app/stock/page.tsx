import { requireSession } from "@/lib/auth";
import { requireAccess } from "@/lib/permissions";
import { db } from "@/lib/db";
import { itemLabel, ITEM_KIND_LABELS, familiesFor } from "@/lib/stock";
import {
  Shell,
  SectionTitle,
  tableClass,
  theadRowClass,
  rowClass,
  thClass,
  fmtDate,
  fmtQty,
} from "../_components/Shell";

export default async function StockPage() {
  const session = await requireSession();
  const level = requireAccess(session.role, "stock");
  const families = familiesFor(level);

  const rows = await db.stock.findMany({
    where: { itemKind: { in: families }, OR: [{ onHand: { not: 0 } }, { reserved: { not: 0 } }] },
    include: {
      rawType: true,
      sortedType: true,
      productModel: true,
      material: true,
      location: true,
      batch: true,
    },
    orderBy: [{ itemKind: "asc" }, { locationId: "asc" }],
  });

  // v2 6F: in-transit stock is visible (out of the source, not yet arrived
  // at the destination) instead of appearing to just vanish — derived
  // directly from active transfers rather than a new stock/movement state.
  const [inTransitTransfers, allRawTypes, allSortedTypes, allModels, allMaterials] = await Promise.all([
    db.transfer.findMany({
      where: { status: "IN_TRANSIT" },
      include: { fromLocation: true, toLocation: true, lines: { where: { itemKind: { in: families } } } },
    }),
    db.rawType.findMany(),
    db.sortedType.findMany(),
    db.productModel.findMany(),
    db.material.findMany(),
  ]);
  const inTransitLines = inTransitTransfers.flatMap((t) =>
    t.lines.map((l) => ({ transfer: t, line: l }))
  );
  const transferLineLabel = (l: (typeof inTransitLines)[number]["line"]) =>
    itemLabel({
      itemKind: l.itemKind,
      rawType: allRawTypes.find((x) => x.id === l.rawTypeId) ?? null,
      sortedType: allSortedTypes.find((x) => x.id === l.sortedTypeId) ?? null,
      productModel: allModels.find((x) => x.id === l.productModelId) ?? null,
      material: allMaterials.find((x) => x.id === l.materialId) ?? null,
    });

  return (
    <Shell title="Stock" wide>
      {inTransitLines.length > 0 && (
        <div className="mb-10">
          <SectionTitle>In transit</SectionTitle>
          <table className={tableClass}>
            <thead>
              <tr className={theadRowClass}>
                <th className={thClass()}>Item</th>
                <th className={thClass()}>From</th>
                <th className={thClass()}>To</th>
                <th className={thClass()}>Quantity</th>
                <th className={thClass()}>Dispatched</th>
              </tr>
            </thead>
            <tbody>
              {inTransitLines.map(({ transfer, line }) => (
                <tr key={line.id} className={rowClass}>
                  <td className="py-2">{transferLineLabel(line)}</td>
                  <td className="py-2">{transfer.fromLocation.name}</td>
                  <td className="py-2">{transfer.toLocation.name}</td>
                  <td className="py-2">{fmtQty(line.quantitySent)}</td>
                  <td className="py-2">{fmtDate(transfer.createdAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {families.map((fam) => {
        const famRows = rows.filter((r) => r.itemKind === fam);
        if (famRows.length === 0) return null;
        return (
          <div key={fam} className="mb-10">
            <SectionTitle>{ITEM_KIND_LABELS[fam]}</SectionTitle>
            <table className={tableClass}>
              <thead>
                <tr className={theadRowClass}>
                  <th className={thClass()}>Item</th>
                  <th className={thClass()}>Location</th>
                  <th className={thClass()}>Batch</th>
                  <th className={thClass()}>Expiry</th>
                  <th className={thClass()}>On hand</th>
                  <th className={thClass()}>Reserved</th>
                  <th className={thClass()}>Available</th>
                </tr>
              </thead>
              <tbody>
                {famRows.map((r) => (
                  <tr key={r.id} className={rowClass}>
                    <td className="py-2">{itemLabel(r)}</td>
                    <td className="py-2">{r.location.name}</td>
                    <td className="py-2 font-mono text-xs">{r.batch?.code ?? "(unbatched)"}</td>
                    <td className="py-2">{fmtDate(r.batch?.expiryDate)}</td>
                    <td className="py-2">{fmtQty(r.onHand)}</td>
                    <td className="py-2">{fmtQty(r.reserved)}</td>
                    <td className="py-2">{fmtQty(r.onHand - r.reserved)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        );
      })}
      {rows.length === 0 && <p className="text-sm text-stone-500">No stock yet.</p>}
    </Shell>
  );
}
