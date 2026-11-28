import Link from "next/link";
import { requireSession } from "@/lib/auth";
import { db } from "@/lib/db";
import { ErrorBanner } from "../../_components/Shell";
import { CatalogShell, inputClass } from "../_components/CatalogShell";
import { createBoxSize } from "./actions";

export default async function ProductModelsPage({
  searchParams: searchParamsPromise,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const searchParams = await searchParamsPromise;
  const session = await requireSession();
  const canWrite = session.role === "SUPER";

  const boxSizes = await db.boxSize.findMany({
    where: { active: true },
    orderBy: { name: "asc" },
    include: { productModels: { where: { active: true }, orderBy: { name: "asc" } } },
  });

  return (
    <CatalogShell title="Product Models" canWrite={canWrite}>
      <ErrorBanner message={searchParams.error} />

      <div className="space-y-6 mb-8">
        {boxSizes.map((bs) => (
          <div key={bs.id}>
            <Link
              href={`/catalog/product-models/${bs.id}`}
              className="text-sm font-medium text-amber-700 hover:underline"
            >
              {bs.name}
            </Link>
            <ul className="mt-1 space-y-0.5">
              {bs.productModels.map((pm) => (
                <li key={pm.id}>
                  <Link
                    href={`/catalog/product-models/${bs.id}/${pm.id}`}
                    className="text-sm text-stone-700 hover:underline"
                  >
                    {pm.name} &times; {bs.boxesPerMasterCarton}
                  </Link>
                </li>
              ))}
              {bs.productModels.length === 0 && (
                <li className="text-sm text-stone-500">No items yet.</li>
              )}
            </ul>
          </div>
        ))}
        {boxSizes.length === 0 && <p className="text-sm text-stone-500">No box sizes yet.</p>}
      </div>

      {canWrite && (
        <form action={createBoxSize} className="space-y-3 max-w-sm">
          <h2 className="text-sm font-medium">Add box size</h2>
          <div>
            <label className="block text-xs mb-1">Name</label>
            <input name="name" required className={inputClass()} placeholder="e.g. 500g Box" />
          </div>
          <div>
            <label className="block text-xs mb-1">Net weight per box (kg)</label>
            <input name="netWeightPerBoxKg" type="number" min="0.01" step="0.01" required className={inputClass()} />
          </div>
          <div>
            <label className="block text-xs mb-1">Boxes per master carton</label>
            <input name="boxesPerMasterCarton" type="number" min="1" step="1" required className={inputClass()} />
          </div>
          <div>
            <label className="block text-xs mb-1">Shelf life (months)</label>
            <input name="shelfLifeMonths" type="number" min="1" step="1" required className={inputClass()} />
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
