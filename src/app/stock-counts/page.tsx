import Link from "next/link";
import { requireSession } from "@/lib/auth";
import { requireAccess, canActDirectly } from "@/lib/permissions";
import { db } from "@/lib/db";
import {
  Shell,
  SectionTitle,
  ErrorBanner,
  tableClass,
  theadRowClass,
  rowClass,
  thClass,
  fmtDate,
  fmtQty,
} from "../_components/Shell";

export default async function StockCountsPage({
  searchParams: searchParamsPromise,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const searchParams = await searchParamsPromise;
  const session = await requireSession();
  const canWrite = canActDirectly(requireAccess(session.role, "stockCounts"));

  const counts = await db.stockCount.findMany({
    orderBy: { createdAt: "desc" },
    take: 20,
    include: {
      location: true,
      lines: true,
      adjustments: { include: { approvalRequest: true } },
    },
  });

  return (
    <Shell title="Stock Counts" badge={canWrite ? undefined : "View only"} wide>
      <ErrorBanner message={searchParams.error} />
      {canWrite && (
        <div className="mb-8">
          <Link href="/stock-counts/new" className="rounded-md bg-amber-700 text-white shadow-sm text-sm font-medium px-4 py-2 hover:opacity-90">
            + New count session
          </Link>
        </div>
      )}

      <SectionTitle>Count sessions</SectionTitle>
      <table className={tableClass}>
        <thead>
          <tr className={theadRowClass}>
            <th className={thClass()}>Date</th>
            <th className={thClass()}>Location</th>
            <th className={thClass()}>Family</th>
            <th className={thClass()}>Lines counted</th>
            <th className={thClass()}>Variances</th>
            <th className={thClass()}>Adjustments</th>
          </tr>
        </thead>
        <tbody>
          {counts.map((c) => {
            const variances = c.lines.filter((l) => Math.abs(l.variance) > 1e-9);
            const approved = c.adjustments.filter((a) => a.approvalRequest?.status === "APPROVED").length;
            const pending = c.adjustments.filter((a) => a.approvalRequest?.status === "PENDING").length;
            return (
              <tr key={c.id} className={rowClass}>
                <td className="py-2">{fmtDate(c.createdAt)}</td>
                <td className="py-2">{c.location.name}</td>
                <td className="py-2">{c.itemKindFilter ?? "All"}</td>
                <td className="py-2">{c.lines.length}</td>
                <td className="py-2">
                  {variances.length === 0
                    ? "None"
                    : variances.map((v) => fmtQty(v.variance)).join(", ")}
                </td>
                <td className="py-2 text-xs">
                  {c.adjustments.length === 0
                    ? "—"
                    : `${approved} approved · ${pending} pending`}
                </td>
              </tr>
            );
          })}
          {counts.length === 0 && (
            <tr><td colSpan={6} className="py-4 text-stone-500">No count sessions yet.</td></tr>
          )}
        </tbody>
      </table>
    </Shell>
  );
}
