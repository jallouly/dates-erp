import { requireSession } from "@/lib/auth";
import { db } from "@/lib/db";
import { ErrorBanner } from "../../_components/Shell";
import { CatalogShell, inputClass } from "../_components/CatalogShell";
import { createSortedType, editSortedType, editVariety, setSortedTypeActive } from "./actions";

export default async function SortedTypesPage({
  searchParams: searchParamsPromise,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const searchParams = await searchParamsPromise;
  const session = await requireSession();
  const canWrite = session.role === "SUPER";

  const [sortedTypes, varieties] = await Promise.all([
    db.sortedType.findMany({
      orderBy: [{ variety: { name: "asc" } }, { grade: "asc" }],
      include: { variety: true },
    }),
    db.dateVariety.findMany({ orderBy: { name: "asc" } }),
  ]);
  const activeVarieties = varieties.filter((v) => v.active);

  const cellInput =
    "w-full rounded-md border border-stone-300 bg-transparent px-2 py-1 text-xs";

  return (
    <CatalogShell title="Sorted Date Types" canWrite={canWrite}>
      <ErrorBanner message={searchParams.error} />

      <h2 className="text-sm font-medium mb-2">Varieties</h2>
      <p className="text-xs text-stone-500 mb-2">
        The code lives here, not on the grade below — every grade under a variety shares its code.
      </p>
      <table className="w-full text-sm mb-8">
        <thead>
          <tr className="text-left text-stone-500 border-b border-stone-200">
            <th className="py-2 font-medium">Name</th>
            <th className="py-2 font-medium">Code</th>
            {canWrite && <th className="py-2 font-medium"></th>}
          </tr>
        </thead>
        <tbody>
          {varieties.map((v) =>
            canWrite ? (
              <tr key={v.id} className="border-b border-stone-100">
                <td className="py-2 pr-2">
                  <input name="name" form={`edit-variety-${v.id}`} defaultValue={v.name} required className={cellInput} />
                </td>
                <td className="py-2 pr-2">
                  <input name="code" form={`edit-variety-${v.id}`} defaultValue={v.code ?? ""} required className={cellInput} />
                </td>
                <td className="py-2 text-right">
                  <form id={`edit-variety-${v.id}`} action={editVariety.bind(null, v.id)}>
                    <button type="submit" className="text-xs text-amber-700 hover:underline">
                      Save
                    </button>
                  </form>
                </td>
              </tr>
            ) : (
              <tr key={v.id} className="border-b border-stone-100">
                <td className="py-2">{v.name}</td>
                <td className="py-2">{v.code ?? "—"}</td>
              </tr>
            )
          )}
          {varieties.length === 0 && (
            <tr>
              <td colSpan={3} className="py-4 text-stone-500">
                No varieties yet — add a grade below with a new variety name to create one.
              </td>
            </tr>
          )}
        </tbody>
      </table>

      <h2 className="text-sm font-medium mb-2">Grades</h2>
      <table className="w-full text-sm mb-8">
        <thead>
          <tr className="text-left text-stone-500 border-b border-stone-200">
            <th className="py-2 font-medium">Variety</th>
            <th className="py-2 font-medium">Grade</th>
            <th className="py-2 font-medium">Code</th>
            <th className="py-2 font-medium">Carton weight (kg)</th>
            <th className="py-2 font-medium">Min stock (cartons)</th>
            <th className="py-2 font-medium">Status</th>
            {canWrite && <th className="py-2 font-medium"></th>}
          </tr>
        </thead>
        <tbody>
          {sortedTypes.map((st) =>
            canWrite ? (
              <tr key={st.id} className="border-b border-stone-100">
                <td className="py-2 text-stone-500">{st.variety.name}</td>
                <td className="py-2 pr-2">
                  <input name="grade" form={`edit-${st.id}`} defaultValue={st.grade} required className={cellInput} />
                </td>
                <td className="py-2 text-stone-500">{st.variety.code ?? "—"}</td>
                <td className="py-2 pr-2">
                  <input
                    name="cartonWeightKg"
                    form={`edit-${st.id}`}
                    type="number"
                    min="0.01"
                    step="0.01"
                    defaultValue={st.cartonWeightKg}
                    required
                    className={cellInput}
                  />
                </td>
                <td className="py-2 pr-2">
                  <input
                    name="minStock"
                    form={`edit-${st.id}`}
                    type="number"
                    min="0"
                    step="0.01"
                    defaultValue={st.minStock}
                    required
                    className={cellInput}
                  />
                </td>
                <td className="py-2">{st.active ? "Active" : "Inactive"}</td>
                <td className="py-2 text-right whitespace-nowrap">
                  <form id={`edit-${st.id}`} action={editSortedType.bind(null, st.id)} className="inline">
                    <input type="hidden" name="sellableBulk" value={st.sellableBulk ? "on" : ""} />
                    <button type="submit" className="text-xs text-amber-700 hover:underline mr-3">
                      Save
                    </button>
                  </form>
                  <form action={setSortedTypeActive.bind(null, st.id, !st.active)} className="inline">
                    <button type="submit" className="text-xs text-red-600 hover:underline">
                      {st.active ? "Deactivate" : "Activate"}
                    </button>
                  </form>
                </td>
              </tr>
            ) : (
              <tr key={st.id} className="border-b border-stone-100">
                <td className="py-2">{st.variety.name}</td>
                <td className="py-2">{st.grade}</td>
                <td className="py-2">{st.variety.code ?? "—"}</td>
                <td className="py-2">{st.cartonWeightKg}</td>
                <td className="py-2">{st.minStock}</td>
                <td className="py-2">{st.active ? "Active" : "Inactive"}</td>
              </tr>
            )
          )}
          {sortedTypes.length === 0 && (
            <tr>
              <td colSpan={7} className="py-4 text-stone-500">
                No sorted date types yet.
              </td>
            </tr>
          )}
        </tbody>
      </table>

      {canWrite && (
        <form action={createSortedType} className="space-y-3 max-w-sm">
          <h2 className="text-sm font-medium">Add sorted date type (grade)</h2>
          <div>
            <label className="block text-xs mb-1">Variety</label>
            <select name="varietyId" defaultValue="" className={inputClass()}>
              <option value="">— pick or name a new one below —</option>
              {activeVarieties.map((v) => (
                <option key={v.id} value={v.id}>{v.name}{v.code ? ` (${v.code})` : ""}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs mb-1">Or new variety name</label>
            <input name="newVarietyName" className={inputClass()} placeholder="e.g. Ajwa" />
          </div>
          <div>
            <label className="block text-xs mb-1">New variety code (only if adding a new variety above)</label>
            <input name="newVarietyCode" className={inputClass()} placeholder="e.g. 1234" />
          </div>
          <div>
            <label className="block text-xs mb-1">Grade</label>
            <input name="grade" required className={inputClass()} placeholder="e.g. VIP, A, M (1)" />
          </div>
          <div>
            <label className="block text-xs mb-1">Carton weight (kg)</label>
            <input name="cartonWeightKg" type="number" min="0.01" step="0.01" defaultValue="20" required className={inputClass()} />
          </div>
          <div>
            <label className="block text-xs mb-1">Minimum stock (cartons)</label>
            <input name="minStock" type="number" min="0" step="0.01" defaultValue="0" required className={inputClass()} />
          </div>
          <label className="flex items-center gap-2 text-sm">
            <input name="sellableBulk" type="checkbox" className="rounded" />
            Sellable in bulk (sold as sorted dates directly)
          </label>
          <button
            type="submit"
            className="rounded-md bg-amber-700 text-white shadow-sm text-sm font-medium px-4 py-2 hover:opacity-90 transition-opacity"
          >
            Add
          </button>
        </form>
      )}
    </CatalogShell>
  );
}
