import Link from "next/link";
import { notFound } from "next/navigation";
import { requireSession } from "@/lib/auth";
import { db } from "@/lib/db";
import { ErrorBanner } from "../../../_components/Shell";
import { CatalogShell, inputClass } from "../../_components/CatalogShell";
import {
  editBoxSize,
  setBoxSizeActive,
  createProductModel,
  editProductModel,
  setProductModelActive,
} from "../actions";

export default async function BoxSizeItemsPage({
  params: paramsPromise,
  searchParams: searchParamsPromise,
}: {
  params: Promise<{ boxSizeId: string }>;
  searchParams: Promise<{ error?: string }>;
}) {
  const params = await paramsPromise;
  const searchParams = await searchParamsPromise;
  const session = await requireSession();
  const canWrite = session.role === "SUPER";

  const boxSize = await db.boxSize.findUnique({
    where: { id: params.boxSizeId },
    include: { productModels: { orderBy: { name: "asc" } } },
  });
  if (!boxSize) notFound();

  const cellInput =
    "w-full rounded-md border border-stone-300 bg-transparent px-2 py-1 text-xs";

  return (
    <CatalogShell title={`${boxSize.name} — Manage`} backHref="/catalog/product-models" canWrite={canWrite}>
      <ErrorBanner message={searchParams.error} />

      <h2 className="text-sm font-medium mb-2">Box size</h2>
      {canWrite ? (
        <form action={editBoxSize.bind(null, boxSize.id)} className="flex flex-wrap items-end gap-3 mb-8">
          <div>
            <label className="block text-xs mb-1">Name</label>
            <input name="name" defaultValue={boxSize.name} required className={inputClass()} />
          </div>
          <div>
            <label className="block text-xs mb-1">Net weight (kg)</label>
            <input name="netWeightPerBoxKg" type="number" min="0.01" step="0.01" defaultValue={boxSize.netWeightPerBoxKg} required className={inputClass()} />
          </div>
          <div>
            <label className="block text-xs mb-1">Boxes / master carton</label>
            <input name="boxesPerMasterCarton" type="number" min="1" step="1" defaultValue={boxSize.boxesPerMasterCarton} required className={inputClass()} />
          </div>
          <div>
            <label className="block text-xs mb-1">Shelf life (months)</label>
            <input name="shelfLifeMonths" type="number" min="1" step="1" defaultValue={boxSize.shelfLifeMonths} required className={inputClass()} />
          </div>
          <button type="submit" className="rounded-md bg-amber-700 text-white shadow-sm text-sm font-medium px-4 py-2 hover:opacity-90 transition-opacity">
            Save
          </button>
          <form action={setBoxSizeActive.bind(null, boxSize.id, !boxSize.active)}>
            <button type="submit" className="text-xs text-red-600 hover:underline">
              {boxSize.active ? "Deactivate" : "Activate"}
            </button>
          </form>
        </form>
      ) : (
        <p className="text-xs text-stone-500 mb-8">
          {boxSize.netWeightPerBoxKg} kg/box · {boxSize.boxesPerMasterCarton} boxes/master carton ·{" "}
          {boxSize.shelfLifeMonths} mo shelf life · {boxSize.active ? "Active" : "Inactive"}
        </p>
      )}

      <h2 className="text-sm font-medium mb-2">Items</h2>
      <table className="w-full text-sm mb-8">
        <thead>
          <tr className="text-left text-stone-500 border-b border-stone-200">
            <th className="py-2 font-medium">Name</th>
            <th className="py-2 font-medium">SKU</th>
            <th className="py-2 font-medium">Min stock (master cartons)</th>
            <th className="py-2 font-medium">Status</th>
            <th className="py-2 font-medium"></th>
          </tr>
        </thead>
        <tbody>
          {boxSize.productModels.map((pm) =>
            canWrite ? (
              <tr key={pm.id} className="border-b border-stone-100">
                <td className="py-2 pr-2">
                  <input name="name" form={`edit-${pm.id}`} defaultValue={pm.name} required className={cellInput} />
                </td>
                <td className="py-2 pr-2">
                  <input name="sku" form={`edit-${pm.id}`} defaultValue={pm.sku} required className={cellInput} />
                </td>
                <td className="py-2 pr-2">
                  <input
                    name="minStockMasterCartons"
                    form={`edit-${pm.id}`}
                    type="number"
                    min="0"
                    step="0.01"
                    defaultValue={pm.minStockMasterCartons}
                    required
                    className={cellInput}
                  />
                </td>
                <td className="py-2">{pm.active ? "Active" : "Inactive"}</td>
                <td className="py-2 text-right whitespace-nowrap">
                  <Link href={`/catalog/product-models/${boxSize.id}/${pm.id}`} className="text-xs text-amber-700 hover:underline mr-3">
                    BOM
                  </Link>
                  <form id={`edit-${pm.id}`} action={editProductModel.bind(null, boxSize.id, pm.id)} className="inline">
                    <button type="submit" className="text-xs text-amber-700 hover:underline mr-3">
                      Save
                    </button>
                  </form>
                  <form action={setProductModelActive.bind(null, boxSize.id, pm.id, !pm.active)} className="inline">
                    <button type="submit" className="text-xs text-red-600 hover:underline">
                      {pm.active ? "Deactivate" : "Activate"}
                    </button>
                  </form>
                </td>
              </tr>
            ) : (
              <tr key={pm.id} className="border-b border-stone-100">
                <td className="py-2">{pm.name}</td>
                <td className="py-2">{pm.sku}</td>
                <td className="py-2">{pm.minStockMasterCartons}</td>
                <td className="py-2">{pm.active ? "Active" : "Inactive"}</td>
                <td className="py-2 text-right">
                  <Link href={`/catalog/product-models/${boxSize.id}/${pm.id}`} className="text-xs text-amber-700 hover:underline">
                    BOM
                  </Link>
                </td>
              </tr>
            )
          )}
          {boxSize.productModels.length === 0 && (
            <tr>
              <td colSpan={5} className="py-4 text-stone-500">
                No items under this box size yet.
              </td>
            </tr>
          )}
        </tbody>
      </table>

      {canWrite && (
        <form action={createProductModel.bind(null, boxSize.id)} className="space-y-3 max-w-sm">
          <h2 className="text-sm font-medium">Add item</h2>
          <div>
            <label className="block text-xs mb-1">Name</label>
            <input name="name" required className={inputClass()} />
          </div>
          <div>
            <label className="block text-xs mb-1">SKU</label>
            <input name="sku" required className={inputClass()} />
          </div>
          <div>
            <label className="block text-xs mb-1">Minimum stock (master cartons)</label>
            <input name="minStockMasterCartons" type="number" min="0" step="0.01" defaultValue="0" required className={inputClass()} />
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
