import { requireSession } from "@/lib/auth";
import { requireAccess, canActDirectly } from "@/lib/permissions";
import { db } from "@/lib/db";
import {
  Shell,
  SectionTitle,
  ErrorBanner,
  inputClass,
  buttonClass,
  tableClass,
  theadRowClass,
  rowClass,
  thClass,
} from "../../_components/Shell";
import { createWorker, requestDeactivateWorker } from "../actions";

export default async function WorkersPage({
  searchParams: searchParamsPromise,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const searchParams = await searchParamsPromise;
  const session = await requireSession();
  const canWrite = canActDirectly(requireAccess(session.role, "workersAgents"));

  const [workers, agents, departments, positions, pendingByWorker] = await Promise.all([
    db.worker.findMany({ orderBy: { name: "asc" }, include: { agent: true, department: true } }),
    db.agent.findMany({ where: { active: true }, orderBy: { name: "asc" } }),
    db.department.findMany({ where: { active: true }, orderBy: { name: "asc" } }),
    db.position.findMany({ where: { active: true }, orderBy: { name: "asc" } }),
    db.approvalRequest.findMany({
      where: { entityType: "Worker", status: "PENDING" },
      select: { entityId: true, kind: true },
    }),
  ]);
  const pendingAdd = new Set(pendingByWorker.filter((r) => r.kind === "WORKER_ADD").map((r) => r.entityId));
  const pendingDeact = new Set(
    pendingByWorker.filter((r) => r.kind === "WORKER_DEACTIVATE").map((r) => r.entityId)
  );

  return (
    <Shell title="Workers" backHref="/hr" backLabel="HR" badge={canWrite ? undefined : "View only"} wide>
      <ErrorBanner message={searchParams.error} />

      <table className={`${tableClass} mb-10`}>
        <thead>
          <tr className={theadRowClass}>
            <th className={thClass()}>Employee ID</th>
            <th className={thClass()}>Name</th>
            <th className={thClass()}>Department</th>
            <th className={thClass()}>Type</th>
            <th className={thClass()}>Salary</th>
            <th className={thClass()}>Commission</th>
            <th className={thClass()}>Phone</th>
            <th className={thClass()}>Status</th>
            {canWrite && <th className={thClass()}></th>}
          </tr>
        </thead>
        <tbody>
          {workers.map((w) => (
            <tr key={w.id} className={rowClass}>
              <td className="py-2 font-mono text-xs">{w.employeeId}</td>
              <td className="py-2">{w.name}</td>
              <td className="py-2">{w.department.name}</td>
              <td className="py-2">
                {w.employmentType === "AGENCY" ? `Agency (${w.agent?.name ?? "?"})` : "Permanent"}
              </td>
              <td className="py-2">
                {w.salaryType === "MONTHLY" ? `${w.monthlySalary ?? 0}/mo` : `${w.dailyRate ?? "default"}/day`}
              </td>
              <td className="py-2">{w.commissionPct !== null ? `${w.commissionPct}%` : "—"}</td>
              <td className="py-2">{w.phone ?? "—"}</td>
              <td className="py-2">
                {pendingAdd.has(w.id)
                  ? "Pending approval"
                  : pendingDeact.has(w.id)
                    ? "Deactivation pending"
                    : w.active
                      ? "Active"
                      : "Inactive"}
              </td>
              {canWrite && (
                <td className="py-2 text-right">
                  {w.active && !pendingDeact.has(w.id) && (
                    <form action={requestDeactivateWorker.bind(null, w.id)}>
                      <button type="submit" className="text-xs text-red-600 hover:underline">
                        Request deactivation
                      </button>
                    </form>
                  )}
                </td>
              )}
            </tr>
          ))}
          {workers.length === 0 && (
            <tr><td colSpan={9} className="py-4 text-stone-500">No workers yet.</td></tr>
          )}
        </tbody>
      </table>

      {canWrite && (
        <form action={createWorker} className="space-y-3 max-w-md">
          <SectionTitle>Add worker (goes to Super for approval)</SectionTitle>
          <div>
            <label className="block text-xs mb-1">Name</label>
            <input name="name" required className={inputClass()} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs mb-1">Department</label>
              <select name="departmentId" required defaultValue="" className={inputClass()}>
                <option value="" disabled>Select…</option>
                {departments.map((d) => (
                  <option key={d.id} value={d.id}>{d.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs mb-1">Position</label>
              <select name="positionId" required defaultValue="" className={inputClass()}>
                <option value="" disabled>Select…</option>
                {positions.map((p) => (
                  <option key={p.id} value={p.id}>{p.name}</option>
                ))}
              </select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            {/* UI label "Source" per v2 — Company vs a specific agency. */}
            <div>
              <label className="block text-xs mb-1">Source</label>
              <select name="employmentType" required defaultValue="PERMANENT" className={inputClass()}>
                <option value="PERMANENT">Company</option>
                <option value="AGENCY">Agency</option>
              </select>
            </div>
            <div>
              <label className="block text-xs mb-1">Agency (if Agency source)</label>
              <select name="agentId" defaultValue="" className={inputClass()}>
                <option value="">—</option>
                {agents.map((a) => (
                  <option key={a.id} value={a.id}>{a.name} ({a.codePrefix})</option>
                ))}
              </select>
            </div>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-xs mb-1">Join date</label>
              <input name="joinDate" type="date" required className={inputClass()} />
            </div>
            <div>
              <label className="block text-xs mb-1">Shift</label>
              <select name="shift" required defaultValue="DAY" className={inputClass()}>
                <option value="DAY">Day</option>
                <option value="NIGHT">Night</option>
                <option value="MIDSHIFT">Midshift</option>
              </select>
            </div>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-xs mb-1">Salary type</label>
              <select name="salaryType" required defaultValue="MONTHLY" className={inputClass()}>
                <option value="MONTHLY">Monthly</option>
                <option value="DAILY">Daily</option>
              </select>
            </div>
            <div>
              <label className="block text-xs mb-1">Monthly salary</label>
              <input name="monthlySalary" type="number" min="0" step="0.01" className={inputClass()} />
            </div>
            <div>
              <label className="block text-xs mb-1">Daily rate</label>
              <input name="dailyRate" type="number" min="0" step="0.01" className={inputClass()} />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs mb-1">Commission % (salesmen only)</label>
              <input name="commissionPct" type="number" min="0" max="100" step="0.1" className={inputClass()} />
            </div>
            <div>
              <label className="block text-xs mb-1">Phone</label>
              <input name="phone" className={inputClass()} />
            </div>
          </div>
          <button type="submit" className={buttonClass()}>Submit for approval</button>
        </form>
      )}
    </Shell>
  );
}
