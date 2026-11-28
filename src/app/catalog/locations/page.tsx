import { requireSession } from "@/lib/auth";
import { db } from "@/lib/db";
import { LOCATION_TYPES } from "@/lib/enums";
import { ErrorBanner } from "../../_components/Shell";
import { CatalogShell, inputClass } from "../_components/CatalogShell";
import { createLocation, editLocation, setLocationActive } from "./actions";

export default async function LocationsPage({
  searchParams: searchParamsPromise,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const searchParams = await searchParamsPromise;
  const session = await requireSession();
  const canWrite = session.role === "SUPER";

  const locations = await db.location.findMany({ orderBy: { name: "asc" } });

  const cellInput =
    "w-full rounded-md border border-stone-300 bg-transparent px-2 py-1 text-xs";

  return (
    <CatalogShell title="Locations" canWrite={canWrite}>
      <ErrorBanner message={searchParams.error} />
      <table className="w-full text-sm mb-8">
        <thead>
          <tr className="text-left text-stone-500 border-b border-stone-200">
            <th className="py-2 font-medium">Name</th>
            <th className="py-2 font-medium">Type</th>
            <th className="py-2 font-medium">Address</th>
            <th className="py-2 font-medium">Status</th>
            {canWrite && <th className="py-2 font-medium"></th>}
          </tr>
        </thead>
        <tbody>
          {locations.map((loc) =>
            canWrite ? (
              <tr key={loc.id} className="border-b border-stone-100">
                <td className="py-2 pr-2">
                  <input name="name" form={`edit-${loc.id}`} defaultValue={loc.name} required className={cellInput} />
                </td>
                <td className="py-2 pr-2">
                  <select name="type" form={`edit-${loc.id}`} defaultValue={loc.type} required className={cellInput}>
                    {LOCATION_TYPES.map((t) => (
                      <option key={t} value={t}>{t}</option>
                    ))}
                  </select>
                </td>
                <td className="py-2 pr-2">
                  <input name="address" form={`edit-${loc.id}`} defaultValue={loc.address ?? ""} className={cellInput} />
                </td>
                <td className="py-2">{loc.active ? "Active" : "Inactive"}</td>
                <td className="py-2 text-right whitespace-nowrap">
                  <form id={`edit-${loc.id}`} action={editLocation.bind(null, loc.id)} className="inline">
                    <button type="submit" className="text-xs text-amber-700 hover:underline mr-3">
                      Save
                    </button>
                  </form>
                  <form action={setLocationActive.bind(null, loc.id, !loc.active)} className="inline">
                    <button type="submit" className="text-xs text-red-600 hover:underline">
                      {loc.active ? "Deactivate" : "Activate"}
                    </button>
                  </form>
                </td>
              </tr>
            ) : (
              <tr key={loc.id} className="border-b border-stone-100">
                <td className="py-2">{loc.name}</td>
                <td className="py-2">{loc.type}</td>
                <td className="py-2">{loc.address ?? "—"}</td>
                <td className="py-2">{loc.active ? "Active" : "Inactive"}</td>
              </tr>
            )
          )}
          {locations.length === 0 && (
            <tr>
              <td colSpan={5} className="py-4 text-stone-500">
                No locations yet.
              </td>
            </tr>
          )}
        </tbody>
      </table>

      {canWrite && (
        <form action={createLocation} className="space-y-3 max-w-sm">
          <h2 className="text-sm font-medium">Add location</h2>
          <div>
            <label className="block text-xs mb-1">Name</label>
            <input name="name" required className={inputClass()} />
          </div>
          <div>
            <label className="block text-xs mb-1">Type</label>
            <select name="type" required className={inputClass()}>
              {LOCATION_TYPES.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs mb-1">Address</label>
            <input name="address" className={inputClass()} />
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
