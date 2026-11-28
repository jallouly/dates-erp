import { requireSession } from "@/lib/auth";
import { requireAccess, canActDirectly } from "@/lib/permissions";
import { db } from "@/lib/db";
import { Shell, ErrorBanner, inputClass, buttonClass, SectionTitle } from "../../_components/Shell";
import { MultiRows } from "../../_components/MultiRows";
import { createSale } from "../actions";

export default async function NewSalePage({
  searchParams: searchParamsPromise,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const searchParams = await searchParamsPromise;
  const session = await requireSession();
  if (!canActDirectly(requireAccess(session.role, "sales"))) {
    throw new Error("No permission.");
  }

  const me = await db.user.findUnique({ where: { id: session.userId }, include: { worker: true } });
  // Spec 5.4: salesman defaults to the logged-in user when they are one.
  const defaultSalesman =
    me?.worker && me.worker.commissionPct !== null ? me.worker.id : "";
  // v2: a SALES-role user only sees their own customers; Office/Super see
  // everyone, including unassigned house accounts.
  const customerFilter =
    session.role === "SALES" ? { active: true, salesmanWorkerId: defaultSalesman || "__none__" } : { active: true };

  const [customers, salesmen, locations, models, bulkTypes] = await Promise.all([
    db.customer.findMany({ where: customerFilter, orderBy: { name: "asc" } }),
    db.worker.findMany({
      where: { active: true, commissionPct: { not: null } },
      orderBy: { name: "asc" },
    }),
    db.location.findMany({ where: { active: true }, orderBy: { name: "asc" } }),
    db.productModel.findMany({ where: { active: true }, orderBy: { name: "asc" } }),
    db.sortedType.findMany({ where: { active: true, sellableBulk: true }, orderBy: { name: "asc" } }),
  ]);

  const itemOptions = [
    ...models.map((m) => ({ value: `FIN:${m.id}`, label: `${m.name} (${m.sku}) — packets` })),
    ...bulkTypes.map((st) => ({ value: `SRT:${st.id}`, label: `${st.name} — bulk ${st.cartonWeightKg} kg ctn` })),
  ];

  return (
    <Shell title="New Sale" backHref="/sales" backLabel="Sales" wide>
      <ErrorBanner message={searchParams.error} />
      <form action={createSale} className="space-y-6 max-w-2xl">
        <div className="max-w-md space-y-4">
          <div>
            <label className="block text-xs mb-1">Customer</label>
            <select name="customerId" required defaultValue="" className={inputClass()}>
              <option value="" disabled>Select customer…</option>
              {customers.map((c) => (
                <option key={c.id} value={c.id}>{c.name}{c.phone ? ` (${c.phone})` : ""}</option>
              ))}
            </select>
            {customers.length === 0 && (
              <p className="text-xs text-stone-500 mt-1">
                No customers yet — ask Office or Super to add one via{" "}
                <a href="/customers" className="underline">Customers</a>.
              </p>
            )}
          </div>
          <div>
            <label className="block text-xs mb-1">Salesman</label>
            <select name="salesmanWorkerId" defaultValue={defaultSalesman} className={inputClass()}>
              <option value="">— None —</option>
              {salesmen.map((w) => (
                <option key={w.id} value={w.id}>{w.name} ({w.commissionPct}%)</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs mb-1">Source location</label>
            <select name="locationId" required defaultValue="" className={inputClass()}>
              <option value="" disabled>Select location…</option>
              {locations.map((l) => (
                <option key={l.id} value={l.id}>{l.name}</option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <SectionTitle>Lines — price is typed per customer (no price list)</SectionTitle>
          <MultiRows
            prefix="lines"
            addLabel="+ Add line"
            fields={[
              { name: "item", label: "Product", type: "select", required: true, options: itemOptions },
              { name: "quantity", label: "Quantity", type: "number", step: "0.01", min: "0.01", required: true },
              { name: "unitPrice", label: "Unit price", type: "number", step: "0.01", min: "0", required: true },
            ]}
          />
        </div>

        <button type="submit" className={buttonClass()}>Post sale (reserves stock)</button>
        <p className="text-xs text-stone-500">
          Quantities become reserved at the source location so the same stock can never be sold
          twice. Stock is deducted when Logistics confirms delivery.
        </p>
      </form>
    </Shell>
  );
}
