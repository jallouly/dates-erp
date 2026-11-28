import { requireSession } from "@/lib/auth";
import { requireAccess, canActDirectly, hasAccess } from "@/lib/permissions";
import { db } from "@/lib/db";
import { itemLabel, ITEM_KIND_LABELS, familiesFor } from "@/lib/stock";
import { Shell, inputClass, buttonClass, fmtQty } from "../../_components/Shell";
import { submitStockCount } from "../actions";

export default async function NewStockCountPage({
  searchParams: searchParamsPromise,
}: {
  searchParams: Promise<{ locationId?: string; itemKindFilter?: string }>;
}) {
  const searchParams = await searchParamsPromise;
  const session = await requireSession();
  if (!canActDirectly(requireAccess(session.role, "stockCounts"))) {
    throw new Error("No permission.");
  }
  // v2 8C: each section counts only its own stock families — same mapping
  // the Stock page uses, so the two never drift apart.
  const families = familiesFor(hasAccess(session.role, "stock") ?? "");

  // v2: only Super can count any location; everyone else always counts HQ.
  const locations = await db.location.findMany({
    where: { active: true, ...(session.role === "SUPER" ? {} : { type: "HEADQUARTERS" }) },
    orderBy: { name: "asc" },
  });
  const { locationId, itemKindFilter } = searchParams;
  if (itemKindFilter && !families.includes(itemKindFilter as (typeof families)[number])) {
    throw new Error("You don't have access to that stock family.");
  }

  // Step 1: pick the location (and optionally one stock family).
  if (!locationId) {
    return (
      <Shell title="New Stock Count" backHref="/stock-counts" backLabel="Stock Counts">
        <form method="GET" className="space-y-4 max-w-md">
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
            <label className="block text-xs mb-1">Stock family (optional)</label>
            <select name="itemKindFilter" defaultValue="" className={inputClass()}>
              <option value="">All families you have access to</option>
              {families.map((k) => (
                <option key={k} value={k}>{ITEM_KIND_LABELS[k]}</option>
              ))}
            </select>
          </div>
          <button type="submit" className={buttonClass()}>Start counting →</button>
        </form>
      </Shell>
    );
  }

  // Step 2: enter counted quantities against book stock.
  const location = await db.location.findUniqueOrThrow({ where: { id: locationId } });
  if (session.role !== "SUPER" && location.type !== "HEADQUARTERS") {
    throw new Error("You can only count Headquarters stock.");
  }
  const stockRows = await db.stock.findMany({
    where: { locationId, itemKind: { in: itemKindFilter ? [itemKindFilter] : families } },
    include: { rawType: true, sortedType: true, productModel: true, material: true, batch: true },
    orderBy: { itemKind: "asc" },
  });

  return (
    <Shell title={`Stock Count — ${location.name}`} backHref="/stock-counts" backLabel="Stock Counts" wide>
      <form action={submitStockCount}>
        <input type="hidden" name="locationId" value={locationId} />
        {itemKindFilter && <input type="hidden" name="itemKindFilter" value={itemKindFilter} />}
        <table className="w-full text-sm mb-6">
          <thead>
            <tr className="text-left text-stone-500 border-b border-stone-200">
              <th className="py-2 font-medium">Family</th>
              <th className="py-2 font-medium">Item</th>
              <th className="py-2 font-medium">Batch</th>
              <th className="py-2 font-medium">Book qty</th>
              <th className="py-2 font-medium">Counted qty</th>
            </tr>
          </thead>
          <tbody>
            {stockRows.map((r) => (
              <tr key={r.id} className="border-b border-stone-100">
                <td className="py-2 text-xs text-stone-500">{r.itemKind}</td>
                <td className="py-2">{itemLabel(r)}</td>
                <td className="py-2 font-mono text-xs">{r.batch?.code ?? "(unbatched)"}</td>
                <td className="py-2">{fmtQty(r.onHand)}</td>
                <td className="py-2">
                  <input
                    name={`count.${r.id}`}
                    type="number"
                    min="0"
                    step="0.01"
                    defaultValue={r.onHand}
                    className="w-28 rounded-md border border-stone-300 bg-transparent px-2 py-1 text-sm"
                  />
                </td>
              </tr>
            ))}
            {stockRows.length === 0 && (
              <tr><td colSpan={5} className="py-4 text-stone-500">No stock rows at this location.</td></tr>
            )}
          </tbody>
        </table>
        {stockRows.length > 0 && (
          <>
            <button type="submit" className={buttonClass()}>Submit count</button>
            <p className="text-xs text-stone-500 mt-2">
              Every variance against book stock becomes a pending adjustment for Super office.
              Stock is corrected only after approval.
            </p>
          </>
        )}
      </form>
    </Shell>
  );
}
