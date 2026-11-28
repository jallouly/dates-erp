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
  fmtMoney,
} from "../_components/Shell";
import { requestCancelSale } from "./actions";

const STATUS_BADGE: Record<string, string> = {
  RESERVED: "bg-blue-100 dark:bg-blue-950 text-blue-700 dark:text-blue-400",
  DELIVERED: "bg-green-100 dark:bg-green-950 text-green-700 dark:text-green-400",
  CANCELLED: "bg-stone-200 text-stone-600",
};

export default async function SalesPage() {
  const session = await requireSession();
  const level = requireAccess(session.role, "sales");
  const canWrite = canActDirectly(level);
  // Spec 5.4: Sales role sees "my sales"; Super/Office/Logistics see all.
  // v2: scoped by the logged-in user's linked salesman Worker, not by who
  // happened to create the record.
  const ownOnly = session.role === "SALES";
  const me = ownOnly
    ? await db.user.findUnique({ where: { id: session.userId }, select: { workerId: true } })
    : null;

  const sales = await db.sale.findMany({
    where: ownOnly ? { salesmanWorkerId: me?.workerId ?? "__none__" } : undefined,
    orderBy: { createdAt: "desc" },
    take: 40,
    include: {
      customer: true,
      salesman: true,
      location: true,
      lines: { include: { productModel: true, sortedType: true } },
    },
  });
  const pendingCancels = new Set(
    (
      await db.approvalRequest.findMany({
        where: { kind: "CANCEL_SALE", status: "PENDING" },
        select: { entityId: true },
      })
    ).map((r) => r.entityId)
  );

  return (
    <Shell title={ownOnly ? "My Sales" : "Sales"} badge={canWrite ? undefined : "View only"} wide>
      {canWrite && (
        <div className="mb-8 flex gap-3">
          <Link href="/sales/new" className="rounded-md bg-amber-700 text-white shadow-sm text-sm font-medium px-4 py-2 hover:opacity-90">
            + New sale
          </Link>
          <Link href="/customers" className="rounded-md border border-stone-300 text-sm font-medium px-4 py-2 hover:bg-stone-100">
            Customers
          </Link>
        </div>
      )}

      <SectionTitle>{ownOnly ? "My sales" : "All sales"}</SectionTitle>
      <table className={tableClass}>
        <thead>
          <tr className={theadRowClass}>
            <th className={thClass()}>Date</th>
            <th className={thClass()}>Customer</th>
            <th className={thClass()}>Salesman</th>
            <th className={thClass()}>Location</th>
            <th className={thClass()}>Lines</th>
            <th className={thClass()}>Total</th>
            <th className={thClass()}>Status</th>
            <th className={thClass()}></th>
          </tr>
        </thead>
        <tbody>
          {sales.map((s) => {
            const total = s.lines.reduce((sum, l) => sum + l.quantity * l.unitPrice, 0);
            const canCancel =
              s.status === "RESERVED" &&
              !pendingCancels.has(s.id) &&
              (session.role === "SUPER" ||
                s.createdByUserId === session.userId ||
                (me?.workerId && s.salesmanWorkerId === me.workerId));
            return (
              <tr key={s.id} className={rowClass}>
                <td className="py-2 align-top">{fmtDate(s.createdAt)}</td>
                <td className="py-2 align-top">{s.customer.name}</td>
                <td className="py-2 align-top">{s.salesman?.name ?? "—"}</td>
                <td className="py-2 align-top">{s.location.name}</td>
                <td className="py-2 align-top">
                  {s.lines.map((l) => (
                    <div key={l.id}>
                      {l.productModel?.name ?? `${l.sortedType?.name} (bulk)`} × {fmtQty(l.quantity)} @{" "}
                      {fmtMoney(l.unitPrice)}
                    </div>
                  ))}
                </td>
                <td className="py-2 align-top">{fmtMoney(total)}</td>
                <td className="py-2 align-top">
                  <span className={`text-xs rounded px-1.5 py-0.5 ${STATUS_BADGE[s.status] ?? ""}`}>
                    {s.status}
                  </span>
                  {pendingCancels.has(s.id) && (
                    <span className="ml-1 text-xs text-stone-500">(cancel pending)</span>
                  )}
                </td>
                <td className="py-2 align-top text-right">
                  {canCancel && (
                    <form action={requestCancelSale.bind(null, s.id)}>
                      <button type="submit" className="text-xs text-red-600 hover:underline">
                        Request cancel
                      </button>
                    </form>
                  )}
                </td>
              </tr>
            );
          })}
          {sales.length === 0 && (
            <tr><td colSpan={8} className="py-4 text-stone-500">No sales yet.</td></tr>
          )}
        </tbody>
      </table>
    </Shell>
  );
}
