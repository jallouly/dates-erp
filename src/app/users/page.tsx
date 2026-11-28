import { requireSession } from "@/lib/auth";
import { requireSuperOffice } from "@/lib/permissions";
import { db } from "@/lib/db";
import { ROLES } from "@/lib/enums";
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
} from "../_components/Shell";
import { createUser, resetPassword, setUserActive } from "./actions";

export default async function UsersPage({
  searchParams: searchParamsPromise,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const searchParams = await searchParamsPromise;
  const session = await requireSession();
  requireSuperOffice(session.role);

  const [users, workers] = await Promise.all([
    db.user.findMany({ orderBy: { username: "asc" }, include: { worker: true } }),
    db.worker.findMany({ where: { active: true, user: null }, orderBy: { name: "asc" } }),
  ]);

  return (
    <Shell title="User Accounts" wide>
      <ErrorBanner message={searchParams.error} />
      <p className="text-xs text-stone-500 mb-6">
        Accounts are created by Super office only — one per worker, no self-registration (spec 12).
      </p>

      <table className={`${tableClass} mb-10`}>
        <thead>
          <tr className={theadRowClass}>
            <th className={thClass()}>Username</th>
            <th className={thClass()}>Role</th>
            <th className={thClass()}>Worker</th>
            <th className={thClass()}>Status</th>
            <th className={thClass()}>Reset password</th>
            <th className={thClass()}></th>
          </tr>
        </thead>
        <tbody>
          {users.map((u) => (
            <tr key={u.id} className={rowClass}>
              <td className="py-2">{u.username}</td>
              <td className="py-2">{u.role}</td>
              <td className="py-2">{u.worker?.name ?? "—"}</td>
              <td className="py-2">{u.active ? "Active" : "Inactive"}</td>
              <td className="py-2">
                <form action={resetPassword.bind(null, u.id)} className="flex gap-2">
                  <input
                    name="password"
                    type="password"
                    placeholder="New password"
                    className="w-36 rounded-md border border-stone-300 bg-transparent px-2 py-1 text-xs"
                  />
                  <button type="submit" className="text-xs text-amber-700 hover:underline">Reset</button>
                </form>
              </td>
              <td className="py-2 text-right">
                {u.id !== session.userId && (
                  <form action={setUserActive.bind(null, u.id, !u.active)}>
                    <button type="submit" className="text-xs text-red-600 hover:underline">
                      {u.active ? "Deactivate" : "Activate"}
                    </button>
                  </form>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      <form action={createUser} className="space-y-3 max-w-md">
        <SectionTitle>Create account</SectionTitle>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs mb-1">Username</label>
            <input name="username" required className={inputClass()} />
          </div>
          <div>
            <label className="block text-xs mb-1">Password (10+ chars, upper/lower/digit)</label>
            <input name="password" type="password" required className={inputClass()} />
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs mb-1">Role</label>
            <select name="role" required defaultValue="" className={inputClass()}>
              <option value="" disabled>Select role…</option>
              {ROLES.map((r) => (
                <option key={r} value={r}>{r}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs mb-1">Link to worker (optional)</label>
            <select name="workerId" defaultValue="" className={inputClass()}>
              <option value="">—</option>
              {workers.map((w) => (
                <option key={w.id} value={w.id}>{w.name}</option>
              ))}
            </select>
          </div>
        </div>
        <button type="submit" className={buttonClass()}>Create account</button>
      </form>
    </Shell>
  );
}
