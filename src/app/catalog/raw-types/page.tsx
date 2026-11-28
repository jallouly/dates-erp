import { requireSession } from "@/lib/auth";
import { db } from "@/lib/db";
import { ErrorBanner } from "../../_components/Shell";
import { CatalogShell, inputClass } from "../_components/CatalogShell";
import { createRawType, editRawType, setRawTypeActive } from "./actions";

export default async function RawTypesPage({
  searchParams: searchParamsPromise,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const searchParams = await searchParamsPromise;
  const session = await requireSession();
  const canWrite = session.role === "SUPER";

  const rawTypes = await db.rawType.findMany({ orderBy: { name: "asc" } });

  const cellInput =
    "w-full rounded-md border border-stone-300 bg-transparent px-2 py-1 text-xs";

  return (
    <CatalogShell title="Raw Date Types" canWrite={canWrite}>
      <ErrorBanner message={searchParams.error} />

      <table className="w-full text-sm mb-8">
        <thead>
          <tr className="text-left text-stone-500 border-b border-stone-200">
            <th className="py-2 font-medium">Name</th>
            <th className="py-2 font-medium">Code</th>
            <th className="py-2 font-medium">Carton weight (kg)</th>
            <th className="py-2 font-medium">Min stock (cartons)</th>
            <th className="py-2 font-medium">Status</th>
            {canWrite && <th className="py-2 font-medium"></th>}
          </tr>
        </thead>
        <tbody>
          {rawTypes.map((rt) =>
            canWrite ? (
              <tr key={rt.id} className="border-b border-stone-100">
                <td className="py-2 pr-2">
                  <input name="name" form={`edit-${rt.id}`} defaultValue={rt.name} required className={cellInput} />
                </td>
                <td className="py-2 pr-2">
                  <input name="code" form={`edit-${rt.id}`} defaultValue={rt.code} required className={cellInput} />
                </td>
                <td className="py-2 pr-2">
                  <input
                    name="cartonWeightKg"
                    form={`edit-${rt.id}`}
                    type="number"
                    min="0.01"
                    step="0.01"
                    defaultValue={rt.cartonWeightKg}
                    required
                    className={cellInput}
                  />
                </td>
                <td className="py-2 pr-2">
                  <input
                    name="minStock"
                    form={`edit-${rt.id}`}
                    type="number"
                    min="0"
                    step="0.01"
                    defaultValue={rt.minStock}
                    required
                    className={cellInput}
                  />
                </td>
                <td className="py-2">{rt.active ? "Active" : "Inactive"}</td>
                <td className="py-2 text-right whitespace-nowrap">
                  <form id={`edit-${rt.id}`} action={editRawType.bind(null, rt.id)} className="inline">
                    <button type="submit" className="text-xs text-amber-700 hover:underline mr-3">
                      Save
                    </button>
                  </form>
                  <form action={setRawTypeActive.bind(null, rt.id, !rt.active)} className="inline">
                    <button type="submit" className="text-xs text-red-600 hover:underline">
                      {rt.active ? "Deactivate" : "Activate"}
                    </button>
                  </form>
                </td>
              </tr>
            ) : (
              <tr key={rt.id} className="border-b border-stone-100">
                <td className="py-2">{rt.name}</td>
                <td className="py-2">{rt.code}</td>
                <td className="py-2">{rt.cartonWeightKg}</td>
                <td className="py-2">{rt.minStock}</td>
                <td className="py-2">{rt.active ? "Active" : "Inactive"}</td>
              </tr>
            )
          )}
          {rawTypes.length === 0 && (
            <tr>
              <td colSpan={6} className="py-4 text-stone-500">
                No raw date types yet.
              </td>
            </tr>
          )}
        </tbody>
      </table>

      {canWrite && (
        <form action={createRawType} className="space-y-3 max-w-sm">
          <h2 className="text-sm font-medium">Add raw date type</h2>
          <div>
            <label className="block text-xs mb-1">Name</label>
            <input name="name" required className={inputClass()} />
          </div>
          <div>
            <label className="block text-xs mb-1">Code</label>
            <input name="code" required className={inputClass()} />
          </div>
          <div>
            <label className="block text-xs mb-1">Carton weight (kg)</label>
            <input name="cartonWeightKg" type="number" min="0.01" step="0.01" defaultValue="25" required className={inputClass()} />
          </div>
          <div>
            <label className="block text-xs mb-1">Minimum stock (cartons)</label>
            <input name="minStock" type="number" min="0" step="0.01" defaultValue="0" required className={inputClass()} />
          </div>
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
