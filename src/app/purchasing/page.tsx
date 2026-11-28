import Link from "next/link";
import { requireSession } from "@/lib/auth";
import { requireAccess, canActDirectly } from "@/lib/permissions";
import { db } from "@/lib/db";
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

export default async function PurchasingPage() {
  const session = await requireSession();
  const level = requireAccess(session.role, "rawPurchases");
  const canWrite = canActDirectly(level);

  const [purchases, receipts, rawTypes, materials, stock] = await Promise.all([
    db.purchase.findMany({
      orderBy: { createdAt: "desc" },
      take: 25,
      include: { supplier: true, rawType: true, location: true, batch: true },
    }),
    db.materialReceipt.findMany({
      orderBy: { createdAt: "desc" },
      take: 25,
      include: { supplier: true, material: true, location: true },
    }),
    db.rawType.findMany({ where: { active: true } }),
    db.material.findMany({ where: { active: true } }),
    db.stock.groupBy({
      by: ["itemKind", "rawTypeId", "materialId"],
      _sum: { onHand: true },
    }),
  ]);

  // Low stock: total on hand at or below minimum (spec section 9).
  const totals = new Map<string, number>();
  for (const s of stock) {
    const key = s.rawTypeId ? `raw:${s.rawTypeId}` : s.materialId ? `mat:${s.materialId}` : null;
    if (key) totals.set(key, (totals.get(key) ?? 0) + (s._sum.onHand ?? 0));
  }
  const lowStock = [
    ...rawTypes
      .filter((rt) => rt.minStock > 0 && (totals.get(`raw:${rt.id}`) ?? 0) <= rt.minStock)
      .map((rt) => ({ name: rt.name, unit: `cartons (${rt.cartonWeightKg} kg)`, have: totals.get(`raw:${rt.id}`) ?? 0, min: rt.minStock })),
    ...materials
      .filter((m) => m.minStock > 0 && (totals.get(`mat:${m.id}`) ?? 0) <= m.minStock)
      .map((m) => ({ name: m.name, unit: m.unit, have: totals.get(`mat:${m.id}`) ?? 0, min: m.minStock })),
  ];

  return (
    <Shell title="Purchasing" badge={canWrite ? undefined : "View only"} wide>
      {canWrite && (
        <div className="flex gap-3 mb-8">
          <Link href="/purchasing/new-purchase" className="rounded-md bg-amber-700 text-white shadow-sm text-sm font-medium px-4 py-2 hover:opacity-90">
            + New raw purchase
          </Link>
          <Link href="/purchasing/new-receipt" className="rounded-md border border-stone-300 text-sm font-medium px-4 py-2 hover:bg-stone-100">
            + New material receipt
          </Link>
          <Link href="/purchasing/suppliers" className="rounded-md border border-stone-300 text-sm font-medium px-4 py-2 hover:bg-stone-100">
            Suppliers
          </Link>
        </div>
      )}

      {lowStock.length > 0 && (
        <div className="mb-8 rounded-md border border-amber-300 dark:border-amber-900 bg-amber-50 dark:bg-amber-950 px-4 py-3">
          <p className="text-sm font-medium text-amber-800 dark:text-amber-300 mb-1">Low stock</p>
          <ul className="text-sm text-amber-700 dark:text-amber-400">
            {lowStock.map((l) => (
              <li key={l.name}>
                {l.name}: {fmtQty(l.have)} {l.unit} (min {fmtQty(l.min)})
              </li>
            ))}
          </ul>
        </div>
      )}

      <SectionTitle>Raw purchases</SectionTitle>
      <table className={`${tableClass} mb-10`}>
        <thead>
          <tr className={theadRowClass}>
            <th className={thClass()}>Date</th>
            <th className={thClass()}>Batch</th>
            <th className={thClass()}>Supplier</th>
            <th className={thClass()}>Raw type</th>
            <th className={thClass()}>Cartons</th>
            <th className={thClass()}>Location</th>
            <th className={thClass()}>Notes</th>
          </tr>
        </thead>
        <tbody>
          {purchases.map((p) => (
            <tr key={p.id} className={rowClass}>
              <td className="py-2">{fmtDate(p.receiveDate)}</td>
              <td className="py-2 font-mono text-xs">{p.batch.code}</td>
              <td className="py-2">{p.supplier.name}</td>
              <td className="py-2">{p.rawType.name}</td>
              <td className="py-2">{fmtQty(p.cartons)}</td>
              <td className="py-2">{p.location.name}</td>
              <td className="py-2 text-stone-500">{p.notes ?? ""}</td>
            </tr>
          ))}
          {purchases.length === 0 && (
            <tr><td colSpan={7} className="py-4 text-stone-500">No purchases yet.</td></tr>
          )}
        </tbody>
      </table>

      <SectionTitle>Material receipts</SectionTitle>
      <table className={tableClass}>
        <thead>
          <tr className={theadRowClass}>
            <th className={thClass()}>Date</th>
            <th className={thClass()}>Material</th>
            <th className={thClass()}>Quantity</th>
            <th className={thClass()}>Supplier</th>
            <th className={thClass()}>Location</th>
          </tr>
        </thead>
        <tbody>
          {receipts.map((r) => (
            <tr key={r.id} className={rowClass}>
              <td className="py-2">{fmtDate(r.date)}</td>
              <td className="py-2">{r.material.name}</td>
              <td className="py-2">{fmtQty(r.quantity)}</td>
              <td className="py-2">{r.supplier?.name ?? "—"}</td>
              <td className="py-2">{r.location.name}</td>
            </tr>
          ))}
          {receipts.length === 0 && (
            <tr><td colSpan={5} className="py-4 text-stone-500">No receipts yet.</td></tr>
          )}
        </tbody>
      </table>
    </Shell>
  );
}
