import { requireSession } from "@/lib/auth";
import { requireAccess, canActDirectly } from "@/lib/permissions";
import { db } from "@/lib/db";
import { itemLabel } from "@/lib/stock";
import { Shell, ErrorBanner, inputClass, buttonClass, SectionTitle, fmtQty } from "../../../_components/Shell";
import { MultiRows } from "../../../_components/MultiRows";
import { createTransfer } from "../../actions";

export default async function NewTransferPage({
  searchParams: searchParamsPromise,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const searchParams = await searchParamsPromise;
  const session = await requireSession();
  if (!canActDirectly(requireAccess(session.role, "deliveriesTransfers"))) {
    throw new Error("No permission.");
  }

  const [locations, stockRows] = await Promise.all([
    db.location.findMany({ where: { active: true }, orderBy: { name: "asc" } }),
    db.stock.findMany({
      where: { onHand: { gt: 0 } },
      include: {
        rawType: true,
        sortedType: true,
        productModel: true,
        material: true,
        location: true,
        batch: true,
      },
      orderBy: [{ locationId: "asc" }, { itemKind: "asc" }],
    }),
  ]);

  const stockOptions = stockRows.map((s) => ({
    value: s.id,
    label: `${itemLabel(s)} @ ${s.location.name}${s.batch ? ` · ${s.batch.code}` : ""} (${fmtQty(s.onHand)})`,
  }));

  return (
    <Shell title="New Transfer" backHref="/logistics" backLabel="Logistics" wide>
      <ErrorBanner message={searchParams.error} />
      <form action={createTransfer} className="space-y-6 max-w-2xl">
        <div className="max-w-md">
          <label className="block text-xs mb-1">Destination location</label>
          <select name="toLocationId" required defaultValue="" className={inputClass()}>
            <option value="" disabled>Select destination…</option>
            {locations.map((l) => (
              <option key={l.id} value={l.id}>{l.name}</option>
            ))}
          </select>
        </div>

        <div>
          <SectionTitle>Lines — pick stock to move (all lines from one source location)</SectionTitle>
          <MultiRows
            prefix="lines"
            addLabel="+ Add line"
            fields={[
              { name: "stockRowId", label: "Stock (item @ location · batch)", type: "select", required: true, options: stockOptions },
              { name: "quantity", label: "Quantity", type: "number", step: "0.01", min: "0.01", required: true },
            ]}
          />
        </div>

        <button type="submit" className={buttonClass()}>Dispatch transfer</button>
        <p className="text-xs text-stone-500">
          Stock leaves the source now and sits in transit until the receiving side confirms the
          quantities actually received.
        </p>
      </form>
    </Shell>
  );
}
