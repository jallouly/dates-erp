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

export default async function PackingPage() {
  const session = await requireSession();
  const canWrite = canActDirectly(requireAccess(session.role, "packingEntries"));

  const entries = await db.packingEntry.findMany({
    orderBy: { createdAt: "desc" },
    take: 30,
    include: {
      location: true,
      productModel: true,
      finishedBatch: true,
      damaged: { include: { material: true } },
      sortedBatches: { include: { sortedBatch: true } },
    },
  });
  // Historical entries (pre-v2) only have the single sortedBatchId, not the
  // sortedBatches join rows — resolve those separately for display.
  const legacyBatchIds = entries.filter((e) => e.sortedBatchId).map((e) => e.sortedBatchId!);
  const legacyBatchCodes = new Map(
    (
      await db.batch.findMany({ where: { id: { in: legacyBatchIds } }, select: { id: true, code: true } })
    ).map((b) => [b.id, b.code])
  );

  return (
    <Shell title="Packing" badge={canWrite ? undefined : "View only"} wide>
      {canWrite && (
        <div className="mb-8">
          <Link href="/packing/new" className="rounded-md bg-amber-700 text-white shadow-sm text-sm font-medium px-4 py-2 hover:opacity-90">
            + New packing entry
          </Link>
        </div>
      )}

      <SectionTitle>Packing entries</SectionTitle>
      <table className={tableClass}>
        <thead>
          <tr className={theadRowClass}>
            <th className={thClass()}>Produced</th>
            <th className={thClass()}>Location</th>
            <th className={thClass()}>Model</th>
            <th className={thClass()}>Sorted batches</th>
            <th className={thClass()}>Ctns used</th>
            <th className={thClass()}>Finished Goods Produced</th>
            <th className={thClass()}>FIN batch</th>
            <th className={thClass()}>Expiry</th>
            <th className={thClass()}>Waste kg</th>
            <th className={thClass()}>Damaged</th>
          </tr>
        </thead>
        <tbody>
          {entries.map((e) => (
            <tr key={e.id} className={rowClass}>
              <td className="py-2">{fmtDate(e.productionDate)}</td>
              <td className="py-2">{e.location.name}</td>
              <td className="py-2">{e.productModel.name}</td>
              <td className="py-2 font-mono text-xs">
                {e.sortedBatches.length > 0
                  ? e.sortedBatches.map((sb) => (
                      <div key={sb.id}>{sb.sortedBatch.code} ({fmtQty(sb.cartons)})</div>
                    ))
                  : (e.sortedBatchId && legacyBatchCodes.get(e.sortedBatchId)) ?? "—"}
              </td>
              <td className="py-2">{fmtQty(e.cartonsUsed)}</td>
              <td className="py-2">
                {fmtQty(e.masterCartonsProduced)} ctn ({fmtQty(e.packetsProduced)} pkt)
              </td>
              <td className="py-2 font-mono text-xs">{e.finishedBatch.code}</td>
              <td className="py-2">{fmtDate(e.finishedBatch.expiryDate)}</td>
              <td className="py-2">
                {fmtQty(e.wasteKg)}
                {e.wasteFlagged && (
                  <span className="ml-1 text-xs rounded bg-amber-100 dark:bg-amber-950 text-amber-700 dark:text-amber-400 px-1.5 py-0.5">
                    over threshold
                  </span>
                )}
              </td>
              <td className="py-2 text-xs text-stone-500">
                {e.damaged.map((d) => `${d.material.name} ×${fmtQty(d.quantity)}`).join(", ") || "—"}
              </td>
            </tr>
          ))}
          {entries.length === 0 && (
            <tr><td colSpan={10} className="py-4 text-stone-500">No packing entries yet.</td></tr>
          )}
        </tbody>
      </table>
    </Shell>
  );
}
