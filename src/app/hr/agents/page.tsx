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
import { createAgent } from "../actions";

export default async function AgentsPage({
  searchParams: searchParamsPromise,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const searchParams = await searchParamsPromise;
  const session = await requireSession();
  const canWrite = canActDirectly(requireAccess(session.role, "workersAgents"));

  const [agents, pending] = await Promise.all([
    db.agent.findMany({ orderBy: { name: "asc" }, include: { workers: true } }),
    db.approvalRequest.findMany({
      where: { entityType: "Agent", kind: "AGENT_ADD", status: "PENDING" },
      select: { entityId: true },
    }),
  ]);
  const pendingIds = new Set(pending.map((p) => p.entityId));

  return (
    <Shell title="Agents" backHref="/hr" backLabel="HR" badge={canWrite ? undefined : "View only"}>
      <ErrorBanner message={searchParams.error} />
      <table className={`${tableClass} mb-8`}>
        <thead>
          <tr className={theadRowClass}>
            <th className={thClass()}>Name</th>
            <th className={thClass()}>Prefix</th>
            <th className={thClass()}>Phone</th>
            <th className={thClass()}>Workers</th>
            <th className={thClass()}>Status</th>
          </tr>
        </thead>
        <tbody>
          {agents.map((a) => (
            <tr key={a.id} className={rowClass}>
              <td className="py-2">{a.name}</td>
              <td className="py-2 font-mono text-xs">{a.codePrefix}</td>
              <td className="py-2">{a.phone ?? "—"}</td>
              <td className="py-2">{a.workers.length}</td>
              <td className="py-2">
                {pendingIds.has(a.id) ? "Pending approval" : a.active ? "Active" : "Inactive"}
              </td>
            </tr>
          ))}
          {agents.length === 0 && (
            <tr><td colSpan={5} className="py-4 text-stone-500">No agents yet.</td></tr>
          )}
        </tbody>
      </table>

      {canWrite && (
        <form action={createAgent} className="space-y-3 max-w-sm">
          <SectionTitle>Add agent (goes to Super for approval)</SectionTitle>
          <div>
            <label className="block text-xs mb-1">Name</label>
            <input name="name" required className={inputClass()} />
          </div>
          <div>
            <label className="block text-xs mb-1">Employee-id prefix (3 letters, e.g. SHM)</label>
            <input name="codePrefix" required maxLength={3} pattern="[A-Za-z]{3}" className={inputClass()} />
          </div>
          <div>
            <label className="block text-xs mb-1">Phone (optional)</label>
            <input name="phone" className={inputClass()} />
          </div>
          <button type="submit" className={buttonClass()}>Submit for approval</button>
        </form>
      )}
    </Shell>
  );
}
