import { requireSession } from "@/lib/auth";
import { requireAccess, canActDirectly } from "@/lib/permissions";
import { db } from "@/lib/db";
import { Shell, ErrorBanner, inputClass, buttonClass } from "../../_components/Shell";
import { createRawPurchase } from "../actions";

export default async function NewPurchasePage({
  searchParams: searchParamsPromise,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const searchParams = await searchParamsPromise;
  const session = await requireSession();
  if (!canActDirectly(requireAccess(session.role, "rawPurchases"))) {
    throw new Error("No permission.");
  }

  const [suppliers, rawTypes, locations] = await Promise.all([
    db.supplier.findMany({ where: { active: true }, orderBy: { name: "asc" } }),
    db.rawType.findMany({ where: { active: true }, orderBy: { name: "asc" } }),
    db.location.findMany({ where: { active: true }, orderBy: { name: "asc" } }),
  ]);
  const today = new Date().toISOString().slice(0, 10);

  return (
    <Shell title="New Raw Purchase" backHref="/purchasing" backLabel="Purchasing">
      <ErrorBanner message={searchParams.error} />
      <form action={createRawPurchase} className="space-y-4 max-w-md">
        <div>
          <label className="block text-xs mb-1">Supplier</label>
          <select name="supplierId" required defaultValue="" className={inputClass()}>
            <option value="" disabled>Select supplier…</option>
            {suppliers.map((s) => (
              <option key={s.id} value={s.id}>{s.name}</option>
            ))}
          </select>
          <p className="text-xs text-stone-500 mt-1">
            Missing a supplier? Add it under Purchasing → Suppliers first.
          </p>
        </div>
        <div>
          <label className="block text-xs mb-1">Raw date type</label>
          <select name="rawTypeId" required defaultValue="" className={inputClass()}>
            <option value="" disabled>Select raw type…</option>
            {rawTypes.map((rt) => (
              <option key={rt.id} value={rt.id}>{rt.name} ({rt.code}, {rt.cartonWeightKg} kg/ctn)</option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-xs mb-1">Cartons (see the selected raw type&apos;s carton weight above)</label>
          <input name="cartons" type="number" min="0.01" step="0.01" required className={inputClass()} />
        </div>
        <div>
          <label className="block text-xs mb-1">Receive date</label>
          <input name="receiveDate" type="date" defaultValue={today} required className={inputClass()} />
        </div>
        <div>
          <label className="block text-xs mb-1">Destination location</label>
          <select name="locationId" required defaultValue="" className={inputClass()}>
            <option value="" disabled>Select location…</option>
            {locations.map((l) => (
              <option key={l.id} value={l.id}>{l.name}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-xs mb-1">Notes (optional)</label>
          <input name="notes" className={inputClass()} />
        </div>
        <button type="submit" className={buttonClass()}>
          Post purchase
        </button>
        <p className="text-xs text-stone-500">
          Posts immediately: creates the RAW batch and adds stock. Editing later requires Super approval.
        </p>
      </form>
    </Shell>
  );
}
