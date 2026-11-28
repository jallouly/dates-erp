import Link from "next/link";
import { requireSession } from "@/lib/auth";
import { requireAccess, canActDirectly } from "@/lib/permissions";
import { db } from "@/lib/db";
import { itemLabel } from "@/lib/stock";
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

export default async function ReturnsPage() {
  const session = await requireSession();
  const canWrite = canActDirectly(requireAccess(session.role, "returns"));

  const returns = await db.return.findMany({
    orderBy: { createdAt: "desc" },
    take: 30,
    include: {
      customer: true,
      supplier: true,
      retailerBranch: { include: { retailer: true } },
      restockLocation: true,
      approvalRequest: true,
      lines: { include: {} },
    },
  });
  const [rawTypes, sortedTypes, models, materials] = await Promise.all([
    db.rawType.findMany(),
    db.sortedType.findMany(),
    db.productModel.findMany(),
    db.material.findMany(),
  ]);
  const nameOf = (l: (typeof returns)[number]["lines"][number]) =>
    itemLabel({
      itemKind: l.itemKind,
      rawType: rawTypes.find((x) => x.id === l.rawTypeId) ?? null,
      sortedType: sortedTypes.find((x) => x.id === l.sortedTypeId) ?? null,
      productModel: models.find((x) => x.id === l.productModelId) ?? null,
      material: materials.find((x) => x.id === l.materialId) ?? null,
    });

  const STATUS_BADGE: Record<string, string> = {
    PENDING: "bg-amber-100 dark:bg-amber-950 text-amber-700 dark:text-amber-400",
    APPROVED: "bg-green-100 dark:bg-green-950 text-green-700 dark:text-green-400",
    REJECTED: "bg-red-100 dark:bg-red-950 text-red-700 dark:text-red-400",
  };

  return (
    <Shell title="Returns" badge={canWrite ? undefined : "View only"} wide>
      {canWrite && (
        <div className="mb-8">
          <Link href="/returns/new" className="rounded-md bg-amber-700 text-white shadow-sm text-sm font-medium px-4 py-2 hover:opacity-90">
            + New return
          </Link>
        </div>
      )}

      <SectionTitle>Returns</SectionTitle>
      <table className={tableClass}>
        <thead>
          <tr className={theadRowClass}>
            <th className={thClass()}>Return date</th>
            <th className={thClass()}>Party</th>
            <th className={thClass()}>Lines</th>
            <th className={thClass()}>Action</th>
            <th className={thClass()}>Location</th>
            <th className={thClass()}>Reason</th>
            <th className={thClass()}>Approval</th>
          </tr>
        </thead>
        <tbody>
          {returns.map((r) => (
            <tr key={r.id} className={rowClass}>
              <td className="py-2 align-top">{fmtDate(r.returnDate)}</td>
              <td className="py-2 align-top">
                {r.party === "CUSTOMER"
                  ? r.customer?.name
                  : r.party === "SUPPLIER"
                    ? r.supplier?.name
                    : `${r.retailerBranch?.retailer.name} — ${r.retailerBranch?.name}`}
                <span className="block text-xs text-stone-500">{r.party.toLowerCase()}</span>
              </td>
              <td className="py-2 align-top">
                {r.lines.map((l) => (
                  <div key={l.id}>{nameOf(l)} × {fmtQty(l.quantity)}</div>
                ))}
              </td>
              <td className="py-2 align-top">{r.action === "RESTOCK" ? "Restock" : "Write off"}</td>
              <td className="py-2 align-top">{r.restockLocation?.name ?? "—"}</td>
              <td className="py-2 align-top text-stone-500">{r.reason}</td>
              <td className="py-2 align-top">
                <span className={`text-xs rounded px-1.5 py-0.5 ${STATUS_BADGE[r.approvalRequest?.status ?? "PENDING"] ?? ""}`}>
                  {r.approvalRequest?.status ?? "PENDING"}
                </span>
              </td>
            </tr>
          ))}
          {returns.length === 0 && (
            <tr><td colSpan={7} className="py-4 text-stone-500">No returns yet.</td></tr>
          )}
        </tbody>
      </table>
    </Shell>
  );
}
