import { requireSession } from "@/lib/auth";
import { requireAccess, canActDirectly } from "@/lib/permissions";
import { db } from "@/lib/db";
import { fmtDate, fmtQty, Shell, ErrorBanner, inputClass, buttonClass, SectionTitle } from "../../_components/Shell";
import { MultiRows } from "../../_components/MultiRows";
import { createSortingEntry } from "../actions";

export default async function NewSortingPage({
  searchParams: searchParamsPromise,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const searchParams = await searchParamsPromise;
  const session = await requireSession();
  if (!canActDirectly(requireAccess(session.role, "sortingEntries"))) {
    throw new Error("No permission.");
  }

  // Raw batches with stock on hand, oldest first (FEFO suggestion, spec 4).
  // Picking the batch fixes both the location and the raw type.
  const rawStock = await db.stock.findMany({
    where: { itemKind: "RAW", batchId: { not: null }, onHand: { gt: 0 } },
    include: { batch: { include: { rawType: true, location: true } } },
  });
  const batchOptions = rawStock
    .filter((s) => s.batch)
    .sort((a, b) => a.batch!.createdAt.getTime() - b.batch!.createdAt.getTime())
    .map((s) => ({
      value: s.batch!.id,
      label: `${s.batch!.code} — ${s.batch!.rawType?.name} (${s.batch!.rawType?.cartonWeightKg} kg/ctn) @ ${s.batch!.location.name} (${fmtQty(s.onHand)} ctn, received ${fmtDate(s.batch!.receiveDate)})`,
    }));

  const sortedTypes = await db.sortedType.findMany({
    where: { active: true },
    include: { variety: true },
    orderBy: [{ variety: { name: "asc" } }, { grade: "asc" }],
  });

  // Sorting-department workers, for the per-employee cartons breakdown.
  const sortingWorkers = await db.worker.findMany({
    where: { active: true, department: { name: "Sorting" } },
    orderBy: { name: "asc" },
  });

  return (
    <Shell title="New Sorting Entry" backHref="/sorting" backLabel="Sorting" wide>
      <ErrorBanner message={searchParams.error} />
      <form action={createSortingEntry} className="space-y-6 max-w-2xl">
        <div className="max-w-md space-y-4">
          <div>
            <label className="block text-xs mb-1">Raw batch (oldest first)</label>
            <select name="rawBatchId" required defaultValue="" className={inputClass()}>
              <option value="" disabled>Select raw batch…</option>
              {batchOptions.map((o) => (
                <option key={o.value} value={o.value}>{o.label}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs mb-1">Cartons taken (see the selected batch&apos;s carton weight above)</label>
            <input name="cartonsTaken" type="number" min="0.01" step="0.01" required className={inputClass()} />
          </div>
        </div>

        <div>
          <SectionTitle>Outputs — one row per sorted type produced</SectionTitle>
          <MultiRows
            prefix="outputs"
            addLabel="+ Add output type"
            fields={[
              {
                name: "sortedTypeId",
                label: "Grade",
                type: "select",
                required: true,
                options: sortedTypes.map((st) => ({
                  value: st.id,
                  label: `${st.grade} (${st.variety.code ?? "no code"}, ${st.cartonWeightKg} kg/ctn)`,
                  group: st.variety.name,
                })),
              },
              { name: "cartons", label: "Cartons", type: "number", step: "0.01", min: "0.01", required: true },
            ]}
          />
        </div>

        <div>
          <SectionTitle>Employees — cartons sorted by each (optional)</SectionTitle>
          <MultiRows
            prefix="workers"
            addLabel="+ Add employee"
            minRows={0}
            fields={[
              {
                name: "workerId",
                label: "Employee",
                type: "select",
                options: sortingWorkers.map((w) => ({ value: w.id, label: `${w.name} (${w.employeeId})` })),
              },
              { name: "cartons", label: "Cartons", type: "number", step: "0.01", min: "0.01" },
            ]}
          />
        </div>

        <button type="submit" className={buttonClass()}>Post sorting entry</button>
        <p className="text-xs text-stone-500">
          Loss kg = raw kg − sorted kg is computed on save; outputs exceeding the raw input are blocked.
        </p>
      </form>
    </Shell>
  );
}
