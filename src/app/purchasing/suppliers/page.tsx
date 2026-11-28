import { requireSession } from "@/lib/auth";
import { requireAccess, canActDirectly } from "@/lib/permissions";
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
} from "../../_components/Shell";
import { createSupplier, editSupplier, setSupplierActive } from "../actions";

export default async function SuppliersPage({
  searchParams: searchParamsPromise,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const searchParams = await searchParamsPromise;
  const session = await requireSession();
  const canWrite = canActDirectly(requireAccess(session.role, "rawPurchases"));
  const suppliers = await db.supplier.findMany({ orderBy: { name: "asc" } });

  const cellInput =
    "w-full rounded-md border border-stone-300 bg-transparent px-2 py-1 text-xs";

  return (
    <Shell title="Suppliers" backHref="/purchasing" backLabel="Purchasing" badge={canWrite ? undefined : "View only"}>
      <ErrorBanner message={searchParams.error} />
      <table className={`${tableClass} mb-8`}>
        <thead>
          <tr className={theadRowClass}>
            <th className={thClass()}>Supplier ID</th>
            <th className={thClass()}>Name</th>
            <th className={thClass()}>Phone</th>
            <th className={thClass()}>Category</th>
            <th className={thClass()}>Status</th>
            {canWrite && <th className={thClass()}></th>}
          </tr>
        </thead>
        <tbody>
          {suppliers.map((s) =>
            canWrite ? (
              <tr key={s.id} className={rowClass}>
                <td className="py-2 font-mono text-xs">{s.supplierId}</td>
                <td className="py-2 pr-2">
                  <input name="name" form={`edit-${s.id}`} defaultValue={s.name} required className={cellInput} />
                </td>
                <td className="py-2 pr-2">
                  <input name="phone" form={`edit-${s.id}`} defaultValue={s.phone ?? ""} className={cellInput} />
                </td>
                <td className="py-2 pr-2">
                  <input
                    name="category"
                    form={`edit-${s.id}`}
                    defaultValue={s.category ?? ""}
                    placeholder="e.g. Dates, Cartons, Packaging"
                    className={cellInput}
                  />
                </td>
                <td className="py-2">{s.active ? "Active" : "Inactive"}</td>
                <td className="py-2 text-right whitespace-nowrap">
                  <form id={`edit-${s.id}`} action={editSupplier.bind(null, s.id)} className="inline">
                    <button type="submit" className="text-xs text-amber-700 hover:underline mr-3">
                      Save
                    </button>
                  </form>
                  <form action={setSupplierActive.bind(null, s.id, !s.active)} className="inline">
                    <button type="submit" className="text-xs text-red-600 hover:underline">
                      {s.active ? "Deactivate" : "Activate"}
                    </button>
                  </form>
                </td>
              </tr>
            ) : (
              <tr key={s.id} className={rowClass}>
                <td className="py-2 font-mono text-xs">{s.supplierId}</td>
                <td className="py-2">{s.name}</td>
                <td className="py-2">{s.phone ?? "—"}</td>
                <td className="py-2">{s.category ?? "—"}</td>
                <td className="py-2">{s.active ? "Active" : "Inactive"}</td>
              </tr>
            )
          )}
          {suppliers.length === 0 && (
            <tr><td colSpan={6} className="py-4 text-stone-500">No suppliers yet.</td></tr>
          )}
        </tbody>
      </table>

      {canWrite && (
        <form action={createSupplier} className="space-y-3 max-w-sm">
          <SectionTitle>Add supplier</SectionTitle>
          <div>
            <label className="block text-xs mb-1">Name</label>
            <input name="name" required className={inputClass()} />
          </div>
          <div>
            <label className="block text-xs mb-1">Phone (optional)</label>
            <input name="phone" className={inputClass()} />
          </div>
          <div>
            <label className="block text-xs mb-1">Category (optional)</label>
            <input name="category" placeholder="e.g. Dates, Cartons, Packaging" className={inputClass()} />
          </div>
          <button type="submit" className={buttonClass()}>Add</button>
        </form>
      )}
    </Shell>
  );
}
