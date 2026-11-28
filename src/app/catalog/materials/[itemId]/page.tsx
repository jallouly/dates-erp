import { notFound } from "next/navigation";
import { requireSession } from "@/lib/auth";
import { db } from "@/lib/db";
import { ErrorBanner } from "../../../_components/Shell";
import { CatalogShell, inputClass } from "../../_components/CatalogShell";
import { createMaterialVariant, editMaterialVariant, setMaterialVariantActive } from "../actions";

export default async function MaterialItemVariantsPage({
  params: paramsPromise,
  searchParams: searchParamsPromise,
}: {
  params: Promise<{ itemId: string }>;
  searchParams: Promise<{ error?: string }>;
}) {
  const params = await paramsPromise;
  const searchParams = await searchParamsPromise;
  const session = await requireSession();
  const canWrite = session.role === "SUPER";

  const item = await db.materialItem.findUnique({
    where: { id: params.itemId },
    include: { materials: { orderBy: [{ size: "asc" }, { variety: "asc" }] } },
  });
  if (!item) notFound();

  const cellInput =
    "w-full rounded-md border border-stone-300 bg-transparent px-2 py-1 text-xs";

  return (
    <CatalogShell title={`${item.name} — Variants`} backHref="/catalog/materials" canWrite={canWrite}>
      <ErrorBanner message={searchParams.error} />

      <table className="w-full text-sm mb-8">
        <thead>
          <tr className="text-left text-stone-500 border-b border-stone-200">
            <th className="py-2 font-medium">Size</th>
            <th className="py-2 font-medium">Variety</th>
            <th className="py-2 font-medium">Unit</th>
            <th className="py-2 font-medium">Min stock</th>
            <th className="py-2 font-medium">Status</th>
            {canWrite && <th className="py-2 font-medium"></th>}
          </tr>
        </thead>
        <tbody>
          {item.materials.map((v) =>
            canWrite ? (
              <tr key={v.id} className="border-b border-stone-100">
                <td className="py-2 pr-2">
                  <input
                    name="size"
                    form={`edit-${v.id}`}
                    defaultValue={v.size ?? ""}
                    required
                    className={cellInput}
                    placeholder="e.g. 1 kg"
                  />
                </td>
                <td className="py-2 pr-2">
                  <input
                    name="variety"
                    form={`edit-${v.id}`}
                    defaultValue={v.variety ?? ""}
                    required
                    className={cellInput}
                    placeholder="e.g. Royal Ajwa Red"
                  />
                </td>
                <td className="py-2 pr-2">
                  <input name="unit" form={`edit-${v.id}`} defaultValue={v.unit} required className={cellInput} />
                </td>
                <td className="py-2 pr-2">
                  <input
                    name="minStock"
                    form={`edit-${v.id}`}
                    type="number"
                    min="0"
                    step="0.01"
                    defaultValue={v.minStock}
                    required
                    className={cellInput}
                  />
                </td>
                <td className="py-2">{v.active ? "Active" : "Inactive"}</td>
                <td className="py-2 text-right whitespace-nowrap">
                  <form id={`edit-${v.id}`} action={editMaterialVariant.bind(null, item.id, v.id)} className="inline">
                    <button type="submit" className="text-xs text-amber-700 hover:underline mr-3">
                      Save
                    </button>
                  </form>
                  <form action={setMaterialVariantActive.bind(null, item.id, v.id, !v.active)} className="inline">
                    <button type="submit" className="text-xs text-red-600 hover:underline">
                      {v.active ? "Deactivate" : "Activate"}
                    </button>
                  </form>
                </td>
              </tr>
            ) : (
              <tr key={v.id} className="border-b border-stone-100">
                <td className="py-2">{v.size}</td>
                <td className="py-2">{v.variety}</td>
                <td className="py-2">{v.unit}</td>
                <td className="py-2">{v.minStock}</td>
                <td className="py-2">{v.active ? "Active" : "Inactive"}</td>
              </tr>
            )
          )}
          {item.materials.length === 0 && (
            <tr>
              <td colSpan={6} className="py-4 text-stone-500">
                No variants yet.
              </td>
            </tr>
          )}
        </tbody>
      </table>

      {canWrite && (
        <form action={createMaterialVariant.bind(null, item.id)} className="space-y-3 max-w-sm">
          <h2 className="text-sm font-medium">Add variant</h2>
          <div>
            <label className="block text-xs mb-1">Size</label>
            <input name="size" required className={inputClass()} placeholder="e.g. 1 kg, 5 kg, 500 gm" />
          </div>
          <div>
            <label className="block text-xs mb-1">Variety</label>
            <input name="variety" required className={inputClass()} placeholder="e.g. Royal Ajwa Red" />
          </div>
          <div>
            <label className="block text-xs mb-1">Unit</label>
            <input name="unit" required defaultValue="piece" className={inputClass()} />
          </div>
          <div>
            <label className="block text-xs mb-1">Minimum stock</label>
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
