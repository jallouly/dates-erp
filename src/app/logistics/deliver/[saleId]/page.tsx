import { notFound } from "next/navigation";
import { requireSession } from "@/lib/auth";
import { requireAccess, canActDirectly } from "@/lib/permissions";
import { db } from "@/lib/db";
import { fefoBatches, allocateFefo, type ItemRef } from "@/lib/stock";
import {
  Shell,
  ErrorBanner,
  buttonClass,
  fmtDate,
  fmtQty,
} from "../../../_components/Shell";
import { confirmDelivery } from "../../actions";

export default async function DeliverPage({
  params: paramsPromise,
  searchParams: searchParamsPromise,
}: {
  params: Promise<{ saleId: string }>;
  searchParams: Promise<{ error?: string }>;
}) {
  const params = await paramsPromise;
  const searchParams = await searchParamsPromise;
  const session = await requireSession();
  if (!canActDirectly(requireAccess(session.role, "deliveriesTransfers"))) {
    throw new Error("No permission.");
  }

  const sale = await db.sale.findUnique({
    where: { id: params.saleId },
    include: {
      customer: true,
      location: true,
      lines: { include: { productModel: true, sortedType: true } },
    },
  });
  if (!sale || sale.status !== "RESERVED") notFound();

  // FEFO suggestion per line: prefill earliest-expiry batches (spec 4, 5.5).
  const lineBatches = await Promise.all(
    sale.lines.map(async (line) => {
      const ref: ItemRef =
        line.kind === "FINISHED"
          ? { itemKind: "FINISHED", productModelId: line.productModelId }
          : { itemKind: "SORTED", sortedTypeId: line.sortedTypeId };
      const batches = await fefoBatches(db, ref, sale.locationId);
      let suggestion: Map<string, number>;
      try {
        suggestion = new Map(allocateFefo(batches, line.quantity).map((p) => [p.batchId, p.quantity]));
      } catch {
        suggestion = new Map(); // not enough stock — leave inputs at 0, action will validate
      }
      return { line, batches, suggestion };
    })
  );

  return (
    <Shell title="Confirm Delivery" backHref="/logistics" backLabel="Logistics" wide>
      <ErrorBanner message={searchParams.error} />
      <p className="text-sm text-stone-600 mb-6">
        {sale.customer.name} · {sale.location.name} · created {fmtDate(sale.createdAt)}
      </p>

      <form action={confirmDelivery.bind(null, sale.id)} className="space-y-8 max-w-2xl">
        {lineBatches.map(({ line, batches, suggestion }) => (
          <div key={line.id}>
            <h2 className="text-sm font-medium mb-2">
              {line.productModel?.name ?? `${line.sortedType?.name} (bulk)`} — quantity{" "}
              {fmtQty(line.quantity)}
            </h2>
            {batches.length === 0 ? (
              <p className="text-sm text-red-600">No batch stock at this location.</p>
            ) : (
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-stone-500 border-b border-stone-200">
                    <th className="py-2 font-medium">Batch (earliest expiry first)</th>
                    <th className="py-2 font-medium">Expiry</th>
                    <th className="py-2 font-medium">On hand</th>
                    <th className="py-2 font-medium">Take</th>
                  </tr>
                </thead>
                <tbody>
                  {batches.map((b) => (
                    <tr key={b.batchId} className="border-b border-stone-100">
                      <td className="py-2 font-mono text-xs">{b.code}</td>
                      <td className="py-2">{fmtDate(b.expiryDate)}</td>
                      <td className="py-2">{fmtQty(b.onHand)}</td>
                      <td className="py-2">
                        <input
                          name={`alloc.${line.id}.${b.batchId}`}
                          type="number"
                          min="0"
                          max={b.onHand}
                          step="0.01"
                          defaultValue={suggestion.get(b.batchId) ?? 0}
                          className="w-24 rounded-md border border-stone-300 bg-transparent px-2 py-1 text-sm"
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        ))}

        <button type="submit" className={buttonClass()}>
          Confirm delivery — deduct stock
        </button>
        <p className="text-xs text-stone-500">
          Batch quantities per line must add up to the line quantity. This marks the sale Delivered
          and is the moment stock leaves the system.
        </p>
      </form>
    </Shell>
  );
}
