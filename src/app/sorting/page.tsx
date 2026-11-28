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

export default async function SortingPage() {
  const session = await requireSession();
  const canWrite = canActDirectly(requireAccess(session.role, "sortingEntries"));

  const entries = await db.sortingEntry.findMany({
    orderBy: { createdAt: "desc" },
    take: 30,
    include: {
      location: true,
      rawType: true,
      outputs: { include: { sortedType: true, sortedBatch: true } },
      workers: { include: { worker: true } },
    },
  });
  const rawBatchCodes = new Map(
    (
      await db.batch.findMany({
        where: { id: { in: entries.map((e) => e.rawBatchId) } },
        select: { id: true, code: true },
      })
    ).map((b) => [b.id, b.code])
  );

  return (
    <Shell title="Sorting" badge={canWrite ? undefined : "View only"} wide>
      {canWrite && (
        <div className="mb-8">
          <Link href="/sorting/new" className="rounded-md bg-amber-700 text-white shadow-sm text-sm font-medium px-4 py-2 hover:opacity-90">
            + New sorting entry
          </Link>
        </div>
      )}

      <SectionTitle>Sorting entries</SectionTitle>
      <table className={tableClass}>
        <thead>
          <tr className={theadRowClass}>
            <th className={thClass()}>Date</th>
            <th className={thClass()}>Location</th>
            <th className={thClass()}>Raw batch</th>
            <th className={thClass()}>Raw type</th>
            <th className={thClass()}>Cartons in</th>
            <th className={thClass()}>Outputs</th>
            <th className={thClass()}>Employees</th>
            <th className={thClass()}>Loss kg</th>
            <th className={thClass()}>Yield %</th>
          </tr>
        </thead>
        <tbody>
          {entries.map((e) => (
            <tr key={e.id} className={rowClass}>
              <td className="py-2">{fmtDate(e.createdAt)}</td>
              <td className="py-2">{e.location.name}</td>
              <td className="py-2 font-mono text-xs">{rawBatchCodes.get(e.rawBatchId) ?? "—"}</td>
              <td className="py-2">{e.rawType.name}</td>
              <td className="py-2">{fmtQty(e.cartonsTaken)}</td>
              <td className="py-2">
                {e.outputs.map((o) => (
                  <div key={o.id}>
                    {o.sortedType.name}: {fmtQty(o.cartons)} ctn{" "}
                    <span className="font-mono text-xs text-stone-500">{o.sortedBatch.code}</span>
                  </div>
                ))}
              </td>
              <td className="py-2 text-xs text-stone-500">
                {e.workers.length === 0
                  ? "—"
                  : e.workers.map((w) => (
                      <div key={w.id}>{w.worker.name}: {fmtQty(w.cartons)} ctn</div>
                    ))}
              </td>
              <td className="py-2">{fmtQty(e.lossKg)}</td>
              <td className="py-2">{e.yieldPct.toFixed(1)}%</td>
            </tr>
          ))}
          {entries.length === 0 && (
            <tr><td colSpan={9} className="py-4 text-stone-500">No sorting entries yet.</td></tr>
          )}
        </tbody>
      </table>
    </Shell>
  );
}
