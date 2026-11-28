import { requireSession } from "@/lib/auth";
import { requireAccess, canActDirectly } from "@/lib/permissions";
import { db } from "@/lib/db";
import { Shell, ErrorBanner, inputClass, buttonClass } from "../../_components/Shell";
import { createMaterialReceipt } from "../actions";

export default async function NewReceiptPage({
  searchParams: searchParamsPromise,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const searchParams = await searchParamsPromise;
  const session = await requireSession();
  if (!canActDirectly(requireAccess(session.role, "rawPurchases"))) {
    throw new Error("No permission.");
  }

  const [suppliers, materials, locations] = await Promise.all([
    db.supplier.findMany({ where: { active: true }, orderBy: { name: "asc" } }),
    db.material.findMany({ where: { active: true }, orderBy: { name: "asc" } }),
    db.location.findMany({ where: { active: true }, orderBy: { name: "asc" } }),
  ]);
  const today = new Date().toISOString().slice(0, 10);

  return (
    <Shell title="New Material Receipt" backHref="/purchasing" backLabel="Purchasing">
      <ErrorBanner message={searchParams.error} />
      <form action={createMaterialReceipt} className="space-y-4 max-w-md">
        <div>
          <label className="block text-xs mb-1">Material</label>
          <select name="materialId" defaultValue="" className={inputClass()}>
            <option value="">— pick or name a new consumable below —</option>
            {materials.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name} {m.kind === "CONSUMABLE" ? "(consumable)" : "(packing material)"}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-xs mb-1">Or new consumable name</label>
          <input name="newConsumableName" className={inputClass()} placeholder="e.g. Gloves, cleaning spray" />
          <p className="text-xs text-stone-500 mt-1">
            Packing materials must be added by Super office in Catalog — this is for consumables only.
          </p>
        </div>
        <div>
          <label className="block text-xs mb-1">Quantity (pieces)</label>
          <input name="quantity" type="number" min="0.01" step="0.01" required className={inputClass()} />
        </div>
        <div>
          <label className="block text-xs mb-1">Supplier (optional)</label>
          <select name="supplierId" defaultValue="" className={inputClass()}>
            <option value="">No supplier</option>
            {suppliers.map((s) => (
              <option key={s.id} value={s.id}>{s.name}</option>
            ))}
          </select>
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
          <label className="block text-xs mb-1">Date</label>
          <input name="date" type="date" defaultValue={today} required className={inputClass()} />
        </div>
        <button type="submit" className={buttonClass()}>
          Post receipt
        </button>
      </form>
    </Shell>
  );
}
