import { requireSession } from "@/lib/auth";
import { requireAccess, canActDirectly } from "@/lib/permissions";
import { db } from "@/lib/db";
import { Shell, ErrorBanner, inputClass, buttonClass, SectionTitle } from "../../_components/Shell";
import { MultiRows } from "../../_components/MultiRows";
import { createReturn } from "../actions";

export default async function NewReturnPage({
  searchParams: searchParamsPromise,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const searchParams = await searchParamsPromise;
  const session = await requireSession();
  if (!canActDirectly(requireAccess(session.role, "returns"))) {
    throw new Error("No permission.");
  }

  const [customers, suppliers, retailers, locations, sales, rawTypes, sortedTypes, models, materials] =
    await Promise.all([
      db.customer.findMany({ where: { active: true }, orderBy: { name: "asc" } }),
      db.supplier.findMany({ where: { active: true }, orderBy: { name: "asc" } }),
      db.retailer.findMany({
        where: { active: true },
        orderBy: { name: "asc" },
        include: { branches: { where: { active: true }, orderBy: { name: "asc" } } },
      }),
      db.location.findMany({ where: { active: true }, orderBy: { name: "asc" } }),
      db.sale.findMany({
        orderBy: { createdAt: "desc" },
        take: 50,
        include: { customer: true },
      }),
      db.rawType.findMany({ where: { active: true }, orderBy: { name: "asc" } }),
      db.sortedType.findMany({ where: { active: true }, orderBy: { name: "asc" } }),
      db.productModel.findMany({ where: { active: true }, orderBy: { name: "asc" } }),
      db.material.findMany({ where: { active: true }, orderBy: { name: "asc" } }),
    ]);
  const canAddRetailer = session.role === "OFFICE" || session.role === "SUPER";
  const today = new Date().toISOString().slice(0, 10);

  const itemOptions = [
    ...models.map((m) => ({ value: `FIN:${m.id}`, label: `${m.name} (packets)` })),
    ...sortedTypes.map((s) => ({ value: `SRT:${s.id}`, label: `${s.name} (${s.cartonWeightKg} kg ctn)` })),
    ...rawTypes.map((r) => ({ value: `RAW:${r.id}`, label: `${r.name} (${r.cartonWeightKg} kg ctn)` })),
    ...materials.map((m) => ({ value: `MAT:${m.id}`, label: `${m.name} (pieces)` })),
  ];

  return (
    <Shell title="New Return" backHref="/returns" backLabel="Returns" wide>
      <ErrorBanner message={searchParams.error} />
      <form action={createReturn} className="space-y-6 max-w-2xl">
        <div className="max-w-md space-y-4">
          <div>
            <label className="block text-xs mb-1">Return type</label>
            <select name="party" required defaultValue="CUSTOMER" className={inputClass()}>
              <option value="CUSTOMER">Customer return (goods coming back)</option>
              <option value="SUPPLIER">Supplier return (goods going back to supplier)</option>
              <option value="RETAIL">Retail return (from a retailer branch)</option>
            </select>
          </div>
          <div>
            <label className="block text-xs mb-1">Customer (for customer returns)</label>
            <select name="customerId" defaultValue="" className={inputClass()}>
              <option value="">—</option>
              {customers.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs mb-1">Supplier (for supplier returns)</label>
            <select name="supplierId" defaultValue="" className={inputClass()}>
              <option value="">—</option>
              {suppliers.map((s) => (
                <option key={s.id} value={s.id}>{s.name}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs mb-1">Retail branch (for retail returns)</label>
            <select name="retailerBranchId" defaultValue="" className={inputClass()}>
              <option value="">—</option>
              {retailers.map((r) => (
                <optgroup key={r.id} label={r.name}>
                  {r.branches.map((b) => (
                    <option key={b.id} value={b.id}>{b.name}</option>
                  ))}
                </optgroup>
              ))}
            </select>
            {canAddRetailer && (
              <div className="grid grid-cols-2 gap-3 mt-2">
                <input name="newRetailerName" placeholder="Or new retailer name" className={inputClass()} />
                <input name="newBranchName" placeholder="New branch name" className={inputClass()} />
              </div>
            )}
          </div>
          <div>
            <label className="block text-xs mb-1">Return date</label>
            <input name="returnDate" type="date" defaultValue={today} required className={inputClass()} />
          </div>
          <div>
            <label className="block text-xs mb-1">Related sale (optional)</label>
            <select name="relatedSaleId" defaultValue="" className={inputClass()}>
              <option value="">—</option>
              {sales.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.createdAt.toISOString().slice(0, 10)} — {s.customer.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs mb-1">Action</label>
            <select name="action" required defaultValue="RESTOCK" className={inputClass()}>
              <option value="RESTOCK">Restock to a location</option>
              <option value="WRITE_OFF">Write off</option>
            </select>
          </div>
          <div>
            <label className="block text-xs mb-1">Location (restock target / supplier-return source)</label>
            <select name="restockLocationId" defaultValue="" className={inputClass()}>
              <option value="">—</option>
              {locations.map((l) => (
                <option key={l.id} value={l.id}>{l.name}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs mb-1">Reason</label>
            <input name="reason" required className={inputClass()} />
          </div>
        </div>

        <div>
          <SectionTitle>Lines</SectionTitle>
          <MultiRows
            prefix="lines"
            addLabel="+ Add line"
            fields={[
              { name: "item", label: "Item", type: "select", required: true, options: itemOptions },
              { name: "quantity", label: "Quantity", type: "number", step: "0.01", min: "0.01", required: true },
              { name: "batchCode", label: "Batch code (if known)", type: "text", placeholder: "e.g. FIN-20260701-001" },
            ]}
          />
        </div>

        <button type="submit" className={buttonClass()}>Submit for Super approval</button>
        <p className="text-xs text-stone-500">
          Nothing changes until Super office approves — then the stock movement executes.
        </p>
      </form>
    </Shell>
  );
}
