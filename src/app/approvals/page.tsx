import { requireSession } from "@/lib/auth";
import { db } from "@/lib/db";
import { OFFICE_DECIDABLE_APPROVAL_KINDS } from "@/lib/enums";
import { approvalSummary } from "@/lib/approvals";
import { itemLabel } from "@/lib/stock";
import {
  Shell,
  SectionTitle,
  ErrorBanner,
  tableClass,
  theadRowClass,
  rowClass,
  thClass,
  fmtDate,
} from "../_components/Shell";
import { decideApproval } from "./actions";

function JsonBlock({ label, json }: { label: string; json: string | null }) {
  if (!json) return null;
  let pretty = json;
  try {
    pretty = JSON.stringify(JSON.parse(json), null, 2);
  } catch {}
  return (
    <details className="text-xs">
      <summary className="cursor-pointer text-stone-500">{label}</summary>
      <pre className="mt-1 rounded bg-stone-100 p-2 overflow-x-auto max-w-md">
        {pretty}
      </pre>
    </details>
  );
}

export default async function ApprovalsPage({
  searchParams: searchParamsPromise,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const searchParams = await searchParamsPromise;
  const session = await requireSession();
  if (session.role !== "SUPER" && session.role !== "OFFICE") {
    throw new Error("No permission.");
  }
  // v2: Office's inbox is scoped to only the kinds they can decide
  // (attendance confirmations) — everything else stays Super-only, both to
  // view and to act on.
  const kindFilter =
    session.role === "OFFICE" ? { kind: { in: [...OFFICE_DECIDABLE_APPROVAL_KINDS] } } : {};

  const [pending, decided] = await Promise.all([
    db.approvalRequest.findMany({
      where: { status: "PENDING", ...kindFilter },
      orderBy: { requestedAt: "asc" },
      include: { requestedBy: true },
    }),
    db.approvalRequest.findMany({
      where: { status: { not: "PENDING" }, ...kindFilter },
      orderBy: { decidedAt: "desc" },
      take: 20,
      include: { requestedBy: true, decidedBy: true },
    }),
  ]);

  // Resolve item/location identity for Stock Adjustment & Waste Write-off
  // requests — Adjustment only stores raw ids, so today's inbox shows
  // quantities with no indication of which item/location they're for.
  const adjustmentIds = [...pending, ...decided]
    .map((r) => r.adjustmentId)
    .filter((id): id is string => !!id);
  const [adjustments, rawTypes, sortedTypes, productModels, materials, locations] = await Promise.all([
    adjustmentIds.length ? db.adjustment.findMany({ where: { id: { in: adjustmentIds } } }) : [],
    db.rawType.findMany(),
    db.sortedType.findMany(),
    db.productModel.findMany(),
    db.material.findMany(),
    db.location.findMany(),
  ]);
  const byId = <T extends { id: string }>(rows: T[]) => new Map(rows.map((r) => [r.id, r]));
  const [rawTypeById, sortedTypeById, productModelById, materialById, locationById, adjustmentById] = [
    byId(rawTypes),
    byId(sortedTypes),
    byId(productModels),
    byId(materials),
    byId(locations),
    byId(adjustments),
  ];

  function adjustmentDetail(adjustmentId: string | null): string | null {
    if (!adjustmentId) return null;
    const a = adjustmentById.get(adjustmentId);
    if (!a) return null;
    const label = itemLabel({
      itemKind: a.itemKind,
      rawType: a.rawTypeId ? rawTypeById.get(a.rawTypeId) ?? null : null,
      sortedType: a.sortedTypeId ? sortedTypeById.get(a.sortedTypeId) ?? null : null,
      productModel: a.productModelId ? productModelById.get(a.productModelId) ?? null : null,
      material: a.materialId ? materialById.get(a.materialId) ?? null : null,
    });
    const locationName = locationById.get(a.locationId)?.name ?? a.locationId;
    return `${label} · ${locationName} · ${a.qtyDelta > 0 ? "+" : ""}${a.qtyDelta}`;
  }

  return (
    <Shell title="Approvals Inbox" badge={session.role === "OFFICE" ? "Attendance confirmations only" : undefined} wide>
      <ErrorBanner message={searchParams.error} />

      <SectionTitle>Pending ({pending.length})</SectionTitle>
      <div className="space-y-4 mb-10">
        {pending.map((r) => (
          <div key={r.id} className="rounded-md border border-stone-200 bg-white p-4">
            <div className="flex items-start justify-between gap-4">
              <div className="space-y-1">
                <p className="text-sm font-medium">{approvalSummary(r)}</p>
                {adjustmentDetail(r.adjustmentId) && (
                  <p className="text-xs font-medium text-amber-800 dark:text-amber-400">
                    {adjustmentDetail(r.adjustmentId)}
                  </p>
                )}
                <p className="text-xs text-stone-500">
                  Requested by {r.requestedBy.username} on {fmtDate(r.requestedAt)} ·{" "}
                  {r.entityType} {r.entityId.slice(0, 8)}
                </p>
                <JsonBlock label="Before" json={r.beforeJson} />
                <JsonBlock label="After / details" json={r.afterJson} />
              </div>
              <form action={decideApproval.bind(null, r.id)} className="flex flex-col items-end gap-2 shrink-0">
                <input
                  name="note"
                  placeholder="Note (optional)"
                  className="w-48 rounded-md border border-stone-300 bg-transparent px-2 py-1 text-xs"
                />
                <div className="flex gap-2">
                  <button
                    type="submit"
                    name="decision"
                    value="APPROVED"
                    className="text-xs rounded-md bg-green-700 text-white font-medium px-3 py-1.5 hover:opacity-90"
                  >
                    Approve
                  </button>
                  <button
                    type="submit"
                    name="decision"
                    value="REJECTED"
                    className="text-xs rounded-md bg-red-700 text-white font-medium px-3 py-1.5 hover:opacity-90"
                  >
                    Reject
                  </button>
                </div>
              </form>
            </div>
          </div>
        ))}
        {pending.length === 0 && <p className="text-sm text-stone-500">Nothing pending.</p>}
      </div>

      <SectionTitle>Recent decisions</SectionTitle>
      <table className={tableClass}>
        <thead>
          <tr className={theadRowClass}>
            <th className={thClass()}>Decided</th>
            <th className={thClass()}>Kind</th>
            <th className={thClass()}>Item</th>
            <th className={thClass()}>Requested by</th>
            <th className={thClass()}>Decision</th>
            <th className={thClass()}>Note</th>
          </tr>
        </thead>
        <tbody>
          {decided.map((r) => (
            <tr key={r.id} className={rowClass}>
              <td className="py-2">{fmtDate(r.decidedAt)}</td>
              <td className="py-2">{approvalSummary(r)}</td>
              <td className="py-2 text-stone-500">{adjustmentDetail(r.adjustmentId) ?? "—"}</td>
              <td className="py-2">{r.requestedBy.username}</td>
              <td className="py-2">
                <span className={`text-xs rounded px-1.5 py-0.5 ${r.status === "APPROVED" ? "bg-green-100 dark:bg-green-950 text-green-700 dark:text-green-400" : "bg-red-100 dark:bg-red-950 text-red-700 dark:text-red-400"}`}>
                  {r.status}
                </span>
              </td>
              <td className="py-2 text-stone-500">{r.decisionNote ?? "—"}</td>
            </tr>
          ))}
          {decided.length === 0 && (
            <tr><td colSpan={6} className="py-4 text-stone-500">No decisions yet.</td></tr>
          )}
        </tbody>
      </table>
    </Shell>
  );
}
