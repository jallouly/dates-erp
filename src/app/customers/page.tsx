import { requireSession } from "@/lib/auth";
import { db } from "@/lib/db";
import {
  Shell,
  SectionTitle,
  ErrorBanner,
  inputClass,
  buttonClass,
  tableClass,
  theadRowClass,
  rowClass,
  thClass,
} from "../_components/Shell";
import {
  createCustomer,
  editCustomerDirect,
  requestEditCustomer,
  setCustomerActive,
  requestDeactivateCustomer,
} from "./actions";

export default async function CustomersPage({
  searchParams: searchParamsPromise,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const searchParams = await searchParamsPromise;
  const session = await requireSession();
  const canWrite = session.role === "OFFICE" || session.role === "SUPER";
  const isSuper = session.role === "SUPER";
  // v2 fix: this page had no role scoping at all — any logged-in user could
  // see every customer, including other salesmen's and house accounts.
  // Sales gets their own customers only (read-only); everyone else who
  // isn't Office/Super is blocked entirely — there's no stated need for
  // Purchasing/HR/Logistics/etc. to browse the customer list.
  if (!canWrite && session.role !== "SALES") {
    throw new Error("No permission.");
  }
  let customerFilter = {};
  if (session.role === "SALES") {
    const me = await db.user.findUnique({ where: { id: session.userId }, select: { workerId: true } });
    customerFilter = { salesmanWorkerId: me?.workerId ?? "__none__" };
  }

  const [customers, pending, salesmen] = await Promise.all([
    db.customer.findMany({ where: customerFilter, orderBy: { name: "asc" }, include: { salesman: true } }),
    db.approvalRequest.findMany({
      where: { entityType: "Customer", status: "PENDING" },
      select: { entityId: true, kind: true },
    }),
    db.worker.findMany({
      where: { active: true, commissionPct: { not: null } },
      orderBy: { name: "asc" },
    }),
  ]);
  const hasPending = (id: string) => pending.some((p) => p.entityId === id);

  const cellInput =
    "w-full rounded-md border border-stone-300 bg-transparent px-2 py-1 text-xs";

  return (
    <Shell title="Customers" badge={canWrite ? undefined : "View only"} wide>
      <ErrorBanner message={searchParams.error} />
      <p className="text-xs text-stone-500 mb-6">
        Customers are added here by Office or Super office, each optionally assigned a salesman —
        a salesman only sees their own customers in Sales. Unassigned customers are house accounts
        handled directly by Office. Super edits and deactivates directly; Office requests go to
        Super for approval.
      </p>

      <table className={`${tableClass} mb-10`}>
        <thead>
          <tr className={theadRowClass}>
            <th className={thClass()}>Customer ID</th>
            <th className={thClass()}>Name</th>
            <th className={thClass()}>Phone</th>
            <th className={thClass()}>Notes</th>
            <th className={thClass()}>Salesman</th>
            <th className={thClass()}>Status</th>
            {canWrite && <th className={thClass()}></th>}
          </tr>
        </thead>
        <tbody>
          {customers.map((c) => {
            const editable = isSuper ? c.active : canWrite && c.active && !hasPending(c.id);
            return editable ? (
              <tr key={c.id} className={rowClass}>
                <td className="py-2 font-mono text-xs">{c.customerId}</td>
                <td className="py-2 pr-2">
                  <input name="name" form={`edit-${c.id}`} defaultValue={c.name} required className={cellInput} />
                </td>
                <td className="py-2 pr-2">
                  <input name="phone" form={`edit-${c.id}`} defaultValue={c.phone ?? ""} className={cellInput} />
                </td>
                <td className="py-2 pr-2">
                  <input name="notes" form={`edit-${c.id}`} defaultValue={c.notes ?? ""} className={cellInput} />
                </td>
                <td className="py-2 pr-2">
                  <select
                    name="salesmanWorkerId"
                    form={`edit-${c.id}`}
                    defaultValue={c.salesmanWorkerId ?? ""}
                    className={cellInput}
                  >
                    <option value="">— House account —</option>
                    {salesmen.map((w) => (
                      <option key={w.id} value={w.id}>{w.name}</option>
                    ))}
                  </select>
                </td>
                <td className="py-2">{isSuper && hasPending(c.id) ? "Active (edit pending)" : "Active"}</td>
                <td className="py-2 text-right whitespace-nowrap">
                  <form
                    id={`edit-${c.id}`}
                    action={(isSuper ? editCustomerDirect : requestEditCustomer).bind(null, c.id)}
                    className="inline"
                  >
                    <button type="submit" className="text-xs text-amber-700 hover:underline mr-3">
                      {isSuper ? "Save" : "Request edit"}
                    </button>
                  </form>
                  <form
                    action={(isSuper ? setCustomerActive.bind(null, c.id, false) : requestDeactivateCustomer.bind(null, c.id))}
                    className="inline"
                  >
                    <button type="submit" className="text-xs text-red-600 hover:underline">
                      {isSuper ? "Deactivate" : "Request deactivation"}
                    </button>
                  </form>
                </td>
              </tr>
            ) : (
              <tr key={c.id} className={rowClass}>
                <td className="py-2 font-mono text-xs">{c.customerId}</td>
                <td className="py-2">{c.name}</td>
                <td className="py-2">{c.phone ?? "—"}</td>
                <td className="py-2 text-stone-500">{c.notes ?? "—"}</td>
                <td className="py-2 text-stone-500">{c.salesman?.name ?? "— house account —"}</td>
                <td className="py-2">
                  {hasPending(c.id) ? "Change pending approval" : c.active ? "Active" : "Inactive"}
                </td>
                {canWrite && (
                  <td className="py-2 text-right">
                    {isSuper && !c.active && (
                      <form action={setCustomerActive.bind(null, c.id, true)}>
                        <button type="submit" className="text-xs text-amber-700 hover:underline">
                          Activate
                        </button>
                      </form>
                    )}
                  </td>
                )}
              </tr>
            );
          })}
          {customers.length === 0 && (
            <tr><td colSpan={7} className="py-4 text-stone-500">No customers yet.</td></tr>
          )}
        </tbody>
      </table>

      {canWrite && (
        <form action={createCustomer} className="space-y-3 max-w-sm">
          <SectionTitle>Add customer</SectionTitle>
          <div>
            <label className="block text-xs mb-1">Name</label>
            <input name="name" required className={inputClass()} />
          </div>
          <div>
            <label className="block text-xs mb-1">Phone</label>
            <input name="phone" className={inputClass()} />
          </div>
          <div>
            <label className="block text-xs mb-1">Notes</label>
            <input name="notes" className={inputClass()} />
          </div>
          <div>
            <label className="block text-xs mb-1">Salesman (optional — blank = house account)</label>
            <select name="salesmanWorkerId" defaultValue="" className={inputClass()}>
              <option value="">— House account (Office/Super only) —</option>
              {salesmen.map((w) => (
                <option key={w.id} value={w.id}>{w.name}</option>
              ))}
            </select>
          </div>
          <button type="submit" className={buttonClass()}>Add customer</button>
        </form>
      )}
    </Shell>
  );
}
