import { requireSession } from "@/lib/auth";
import { requireSuperOffice } from "@/lib/permissions";
import { db } from "@/lib/db";
import {
  Shell,
  inputClass,
  tableClass,
  theadRowClass,
  rowClass,
  thClass,
} from "../_components/Shell";

function JsonBlock({ label, json }: { label: string; json: string | null }) {
  if (!json) return null;
  let pretty = json;
  try {
    pretty = JSON.stringify(JSON.parse(json), null, 2);
  } catch {}
  return (
    <details className="text-xs">
      <summary className="cursor-pointer text-stone-500">{label}</summary>
      <pre className="mt-1 rounded bg-stone-100 p-2 overflow-x-auto max-w-md whitespace-pre-wrap">
        {pretty}
      </pre>
    </details>
  );
}

export default async function AuditLogPage({
  searchParams: searchParamsPromise,
}: {
  searchParams: Promise<{ entity?: string; user?: string }>;
}) {
  const searchParams = await searchParamsPromise;
  const session = await requireSession();
  requireSuperOffice(session.role);

  const logs = await db.auditLog.findMany({
    where: {
      ...(searchParams.entity ? { entityType: { contains: searchParams.entity } } : {}),
      ...(searchParams.user ? { user: { username: { contains: searchParams.user } } } : {}),
    },
    orderBy: { createdAt: "desc" },
    take: 100,
    include: { user: true },
  });

  return (
    <Shell title="Audit Log" wide>
      <form method="GET" className="mb-6 flex items-end gap-3 max-w-lg">
        <div>
          <label className="block text-xs mb-1">Entity type</label>
          <input name="entity" defaultValue={searchParams.entity ?? ""} placeholder="e.g. Sale" className={inputClass()} />
        </div>
        <div>
          <label className="block text-xs mb-1">Username</label>
          <input name="user" defaultValue={searchParams.user ?? ""} className={inputClass()} />
        </div>
        <button type="submit" className="rounded-md border border-stone-300 text-sm px-3 py-2">
          Filter
        </button>
      </form>

      <table className={tableClass}>
        <thead>
          <tr className={theadRowClass}>
            <th className={thClass()}>When</th>
            <th className={thClass()}>User</th>
            <th className={thClass()}>Action</th>
            <th className={thClass()}>Entity</th>
            <th className={thClass()}>Before → After</th>
          </tr>
        </thead>
        <tbody>
          {logs.map((l) => (
            <tr key={l.id} className={rowClass}>
              <td className="py-2 whitespace-nowrap text-xs">{l.createdAt.toISOString().replace("T", " ").slice(0, 19)}</td>
              <td className="py-2">{l.user.username}</td>
              <td className="py-2">{l.action}</td>
              <td className="py-2">
                {l.entityType} <span className="text-xs text-stone-500">{l.entityId.slice(0, 8)}</span>
              </td>
              <td className="py-2 text-xs text-stone-500 max-w-md space-y-1">
                <JsonBlock label="Before" json={l.beforeJson} />
                <JsonBlock label="After" json={l.afterJson} />
                {!l.beforeJson && !l.afterJson && "—"}
              </td>
            </tr>
          ))}
          {logs.length === 0 && (
            <tr><td colSpan={5} className="py-4 text-stone-500">No log entries.</td></tr>
          )}
        </tbody>
      </table>
    </Shell>
  );
}
