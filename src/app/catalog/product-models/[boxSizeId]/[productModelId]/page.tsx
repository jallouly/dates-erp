import { notFound } from "next/navigation";
import { requireSession } from "@/lib/auth";
import { db } from "@/lib/db";
import { BOM_BASES } from "@/lib/enums";
import { ErrorBanner } from "../../../../_components/Shell";
import { CatalogShell, inputClass } from "../../../_components/CatalogShell";
import { addBomLine, removeBomLine } from "../../actions";

export default async function ProductModelBomPage({
  params: paramsPromise,
  searchParams: searchParamsPromise,
}: {
  params: Promise<{ boxSizeId: string; productModelId: string }>;
  searchParams: Promise<{ error?: string }>;
}) {
  const params = await paramsPromise;
  const searchParams = await searchParamsPromise;
  const session = await requireSession();
  const canWrite = session.role === "SUPER";

  const productModel = await db.productModel.findUnique({
    where: { id: params.productModelId },
    include: { bomLines: { include: { material: true } }, boxSize: true },
  });

  if (!productModel || productModel.boxSizeId !== params.boxSizeId) {
    notFound();
  }

  // Only offer materials that actually belong to this item's box size (or
  // generic/simple materials with no box size at all) — avoids picking a
  // material sized for a different box size by mistake.
  const materials = await db.material.findMany({
    where: { active: true, OR: [{ boxSizeId: productModel.boxSizeId }, { boxSizeId: null }] },
    orderBy: { name: "asc" },
  });

  return (
    <CatalogShell
      title={`BOM — ${productModel.name}`}
      backHref={`/catalog/product-models/${params.boxSizeId}`}
      canWrite={canWrite}
    >
      <ErrorBanner message={searchParams.error} />
      <p className="text-sm text-stone-500 mb-4">
        SKU {productModel.sku} · {productModel.boxSize.name} ({productModel.boxSize.boxesPerMasterCarton} boxes per master carton)
      </p>

      <table className="w-full text-sm mb-8">
        <thead>
          <tr className="text-left text-stone-500 border-b border-stone-200">
            <th className="py-2 font-medium">Material</th>
            <th className="py-2 font-medium">Quantity</th>
            <th className="py-2 font-medium">Basis</th>
            {canWrite && <th className="py-2 font-medium"></th>}
          </tr>
        </thead>
        <tbody>
          {productModel.bomLines.map((line) => (
            <tr key={line.id} className="border-b border-stone-100">
              <td className="py-2">{line.material.name}</td>
              <td className="py-2">{line.quantity}</td>
              <td className="py-2">{line.basis === "PER_BOX" ? "Per box" : "Per master carton"}</td>
              {canWrite && (
                <td className="py-2 text-right">
                  <form action={removeBomLine.bind(null, params.boxSizeId, productModel.id, line.id)}>
                    <button type="submit" className="text-xs text-red-600 hover:underline">
                      Remove
                    </button>
                  </form>
                </td>
              )}
            </tr>
          ))}
          {productModel.bomLines.length === 0 && (
            <tr>
              <td colSpan={4} className="py-4 text-stone-500">
                No BOM lines yet.
              </td>
            </tr>
          )}
        </tbody>
      </table>

      {canWrite && (
        <form action={addBomLine.bind(null, params.boxSizeId)} className="space-y-3 max-w-sm">
          <h2 className="text-sm font-medium">Add BOM line</h2>
          <input type="hidden" name="productModelId" value={productModel.id} />
          <div>
            <label className="block text-xs mb-1">Material</label>
            <select name="materialId" required className={inputClass()}>
              {materials.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name}
                </option>
              ))}
            </select>
            {materials.length === 0 && (
              <p className="text-xs text-stone-500 mt-1">Add an active packaging material first.</p>
            )}
          </div>
          <div>
            <label className="block text-xs mb-1">Quantity</label>
            <input name="quantity" type="number" min="0.01" step="0.01" required className={inputClass()} />
          </div>
          <div>
            <label className="block text-xs mb-1">Basis</label>
            <select name="basis" required className={inputClass()}>
              {BOM_BASES.map((b) => (
                <option key={b} value={b}>
                  {b === "PER_BOX" ? "Per box" : "Per master carton"}
                </option>
              ))}
            </select>
          </div>
          <button
            type="submit"
            disabled={materials.length === 0}
            className="rounded-md bg-amber-700 text-white shadow-sm text-sm font-medium px-4 py-2 hover:opacity-90 transition-opacity disabled:opacity-50"
          >
            Add line
          </button>
        </form>
      )}
    </CatalogShell>
  );
}
