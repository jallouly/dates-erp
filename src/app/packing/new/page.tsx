import { requireSession } from "@/lib/auth";
import { requireAccess, canActDirectly } from "@/lib/permissions";
import { db } from "@/lib/db";
import { Shell, ErrorBanner, inputClass, buttonClass, SectionTitle } from "../../_components/Shell";
import { MultiRows } from "../../_components/MultiRows";
import { createPackingEntry } from "../actions";

export default async function NewPackingPage({
  searchParams: searchParamsPromise,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const searchParams = await searchParamsPromise;
  const session = await requireSession();
  if (!canActDirectly(requireAccess(session.role, "packingEntries"))) {
    throw new Error("No permission.");
  }

  const [models, sortedTypes, materials, locations] = await Promise.all([
    db.productModel.findMany({
      where: { active: true },
      orderBy: { name: "asc" },
      include: { boxSize: true },
    }),
    db.sortedType.findMany({
      where: { active: true },
      orderBy: [{ variety: { name: "asc" } }, { grade: "asc" }],
      include: { variety: true },
    }),
    db.material.findMany({ where: { active: true, kind: "PACKING_MATERIAL" }, orderBy: { name: "asc" } }),
    db.location.findMany({ where: { active: true }, orderBy: { name: "asc" } }),
  ]);
  const today = new Date().toISOString().slice(0, 10);

  return (
    <Shell title="New Packing Entry" backHref="/packing" backLabel="Packing" wide>
      <ErrorBanner message={searchParams.error} />
      <form action={createPackingEntry} className="space-y-6 max-w-2xl">
        <div className="max-w-md space-y-4">
          <div>
            <label className="block text-xs mb-1">Product model</label>
            <select name="productModelId" required defaultValue="" className={inputClass()}>
              <option value="" disabled>Select model…</option>
              {models.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name} ({m.sku}) — {m.boxSize.boxesPerMasterCarton} pkt/carton
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs mb-1">Sorted type consumed</label>
            <select name="sortedTypeId" required defaultValue="" className={inputClass()}>
              <option value="" disabled>Select grade…</option>
              {sortedTypes.map((st) => (
                <option key={st.id} value={st.id}>
                  {st.variety.name} {st.grade} ({st.cartonWeightKg} kg/ctn)
                </option>
              ))}
            </select>
            <p className="text-xs text-stone-500 mt-1">
              Which grade this run is packed from — the same finished item can be packed from
              whichever grade is actually in stock.
            </p>
          </div>
          <div>
            <label className="block text-xs mb-1">Location</label>
            <select name="locationId" required defaultValue="" className={inputClass()}>
              <option value="" disabled>Select location…</option>
              {locations.map((l) => (
                <option key={l.id} value={l.id}>{l.name}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs mb-1">Sorted cartons used (see the selected grade&apos;s carton weight above)</label>
            <input name="cartonsUsed" type="number" min="0.01" step="0.01" required className={inputClass()} />
            <p className="text-xs text-stone-500 mt-1">
              Drawn automatically from the oldest stock of the selected grade (FEFO) — no need to
              pick a batch. Blocked if there isn&apos;t enough on hand.
            </p>
          </div>
          <div>
            <label className="block text-xs mb-1">Finished Goods Produced (cartons)</label>
            <input name="masterCartonsProduced" type="number" min="0.01" step="0.01" required className={inputClass()} />
            <p className="text-xs text-stone-500 mt-1">
              Packets = cartons × the model&apos;s packets-per-carton — that&apos;s the real unit Stock,
              Sales and Delivery track for finished goods.
            </p>
          </div>
          <div>
            <label className="block text-xs mb-1">Production date</label>
            <input name="productionDate" type="date" defaultValue={today} required className={inputClass()} />
          </div>
          <div>
            <label className="block text-xs mb-1">Expiry date (blank = production + shelf life)</label>
            <input name="expiryDate" type="date" className={inputClass()} />
          </div>
        </div>

        <div>
          <SectionTitle>Damaged materials (beyond the BOM)</SectionTitle>
          <MultiRows
            prefix="damaged"
            minRows={0}
            addLabel="+ Add damaged material"
            fields={[
              {
                name: "materialId",
                label: "Material",
                type: "select",
                options: materials.map((m) => ({ value: m.id, label: m.name })),
              },
              { name: "quantity", label: "Quantity", type: "number", step: "0.01", min: "0.01" },
            ]}
          />
        </div>

        <button type="submit" className={buttonClass()}>Post packing entry</button>
        <p className="text-xs text-stone-500">
          Materials are auto-deducted from the batch&apos;s location per the model BOM; waste kg is
          computed and flagged above the threshold.
        </p>
      </form>
    </Shell>
  );
}
