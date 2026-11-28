import Link from "next/link";
import { requireSession } from "@/lib/auth";
import { db } from "@/lib/db";
import { ErrorBanner } from "../../_components/Shell";
import { CatalogShell, inputClass } from "../_components/CatalogShell";
import {
  createMaterial,
  editMaterialSimple,
  setMaterialActive,
  createMaterialItem,
  editMaterialItem,
  setMaterialItemActive,
} from "./actions";

export default async function MaterialsPage({
  searchParams: searchParamsPromise,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const searchParams = await searchParamsPromise;
  const session = await requireSession();
  const canWrite = session.role === "SUPER";

  const [items, simpleMaterials] = await Promise.all([
    db.materialItem.findMany({
      orderBy: { name: "asc" },
      include: { _count: { select: { materials: true } } },
    }),
    db.material.findMany({
      where: { itemId: null, kind: "PACKING_MATERIAL" },
      orderBy: { name: "asc" },
    }),
  ]);

  const cellInput =
    "w-full rounded-md border border-stone-300 bg-transparent px-2 py-1 text-xs";

  return (
    <CatalogShell title="Packaging Materials" canWrite={canWrite}>
      <ErrorBanner message={searchParams.error} />

      <h2 className="text-sm font-medium mb-2">Items with size/variety variants</h2>
      <p className="text-xs text-stone-500 mb-2">
        Pick an item (e.g. Master Carton) to see its size and variety variants — each variant is
        its own trackable material with its own stock.
      </p>
      <table className="w-full text-sm mb-8">
        <thead>
          <tr className="text-left text-stone-500 border-b border-stone-200">
            <th className="py-2 font-medium">Item</th>
            <th className="py-2 font-medium">Variants</th>
            <th className="py-2 font-medium">Status</th>
            {canWrite && <th className="py-2 font-medium"></th>}
          </tr>
        </thead>
        <tbody>
          {items.map((it) =>
            canWrite ? (
              <tr key={it.id} className="border-b border-stone-100">
                <td className="py-2 pr-2">
                  <input name="name" form={`edit-item-${it.id}`} defaultValue={it.name} required className={cellInput} />
                </td>
                <td className="py-2">
                  <Link href={`/catalog/materials/${it.id}`} className="text-amber-700 hover:underline">
                    {it._count.materials}
                  </Link>
                </td>
                <td className="py-2">{it.active ? "Active" : "Inactive"}</td>
                <td className="py-2 text-right whitespace-nowrap">
                  <form id={`edit-item-${it.id}`} action={editMaterialItem.bind(null, it.id)} className="inline">
                    <button type="submit" className="text-xs text-amber-700 hover:underline mr-3">
                      Save
                    </button>
                  </form>
                  <form action={setMaterialItemActive.bind(null, it.id, !it.active)} className="inline">
                    <button type="submit" className="text-xs text-red-600 hover:underline">
                      {it.active ? "Deactivate" : "Activate"}
                    </button>
                  </form>
                </td>
              </tr>
            ) : (
              <tr key={it.id} className="border-b border-stone-100">
                <td className="py-2">{it.name}</td>
                <td className="py-2">
                  <Link href={`/catalog/materials/${it.id}`} className="text-amber-700 hover:underline">
                    {it._count.materials}
                  </Link>
                </td>
                <td className="py-2">{it.active ? "Active" : "Inactive"}</td>
              </tr>
            )
          )}
          {items.length === 0 && (
            <tr>
              <td colSpan={4} className="py-4 text-stone-500">
                No items with variants yet.
              </td>
            </tr>
          )}
        </tbody>
      </table>

      {canWrite && (
        <form action={createMaterialItem} className="space-y-3 max-w-sm mb-10">
          <h2 className="text-sm font-medium">Add item</h2>
          <div>
            <label className="block text-xs mb-1">Name</label>
            <input name="name" required className={inputClass()} placeholder="e.g. Master Carton" />
          </div>
          <button
            type="submit"
            className="rounded-md bg-amber-700 text-white shadow-sm text-sm font-medium px-4 py-2 hover:opacity-90 transition-opacity"
          >
            Add item
          </button>
        </form>
      )}

      <h2 className="text-sm font-medium mb-2">Simple materials (no size/variety variants)</h2>
      <table className="w-full text-sm mb-8">
        <thead>
          <tr className="text-left text-stone-500 border-b border-stone-200">
            <th className="py-2 font-medium">Name</th>
            <th className="py-2 font-medium">Unit</th>
            <th className="py-2 font-medium">Min stock</th>
            <th className="py-2 font-medium">Status</th>
            {canWrite && <th className="py-2 font-medium"></th>}
          </tr>
        </thead>
        <tbody>
          {simpleMaterials.map((m) =>
            canWrite ? (
              <tr key={m.id} className="border-b border-stone-100">
                <td className="py-2 pr-2">
                  <input name="name" form={`edit-mat-${m.id}`} defaultValue={m.name} required className={cellInput} />
                </td>
                <td className="py-2 pr-2">
                  <input name="unit" form={`edit-mat-${m.id}`} defaultValue={m.unit} required className={cellInput} />
                </td>
                <td className="py-2 pr-2">
                  <input
                    name="minStock"
                    form={`edit-mat-${m.id}`}
                    type="number"
                    min="0"
                    step="0.01"
                    defaultValue={m.minStock}
                    required
                    className={cellInput}
                  />
                </td>
                <td className="py-2">{m.active ? "Active" : "Inactive"}</td>
                <td className="py-2 text-right whitespace-nowrap">
                  <form id={`edit-mat-${m.id}`} action={editMaterialSimple.bind(null, m.id)} className="inline">
                    <button type="submit" className="text-xs text-amber-700 hover:underline mr-3">
                      Save
                    </button>
                  </form>
                  <form action={setMaterialActive.bind(null, m.id, !m.active)} className="inline">
                    <button type="submit" className="text-xs text-red-600 hover:underline">
                      {m.active ? "Deactivate" : "Activate"}
                    </button>
                  </form>
                </td>
              </tr>
            ) : (
              <tr key={m.id} className="border-b border-stone-100">
                <td className="py-2">{m.name}</td>
                <td className="py-2">{m.unit}</td>
                <td className="py-2">{m.minStock}</td>
                <td className="py-2">{m.active ? "Active" : "Inactive"}</td>
              </tr>
            )
          )}
          {simpleMaterials.length === 0 && (
            <tr>
              <td colSpan={5} className="py-4 text-stone-500">
                No simple materials yet.
              </td>
            </tr>
          )}
        </tbody>
      </table>

      {canWrite && (
        <form action={createMaterial} className="space-y-3 max-w-sm">
          <h2 className="text-sm font-medium">Add simple packaging material</h2>
          <div>
            <label className="block text-xs mb-1">Name</label>
            <input name="name" required placeholder="e.g. Box Bottom, Cover, Sticker" className={inputClass()} />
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
