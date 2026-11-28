import { requireSession } from "@/lib/auth";
import { db } from "@/lib/db";
import { Shell, SectionTitle, inputClass, buttonClass } from "../../_components/Shell";
import { createDepartment, setDepartmentActive, createPosition, setPositionActive } from "../actions";

export default async function DepartmentsPage() {
  const session = await requireSession();
  const canWrite = session.role === "SUPER";

  const [departments, positions] = await Promise.all([
    db.department.findMany({ orderBy: { name: "asc" } }),
    db.position.findMany({ orderBy: { name: "asc" } }),
  ]);

  return (
    <Shell title="Departments & Positions" backHref="/hr" backLabel="HR" badge={canWrite ? undefined : "View only"} wide>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-10">
        <div>
          <SectionTitle>Departments</SectionTitle>
          <table className="w-full text-sm mb-6">
            <thead>
              <tr className="text-left text-stone-500 border-b border-stone-200">
                <th className="py-2 font-medium">Name</th>
                <th className="py-2 font-medium">Status</th>
                {canWrite && <th className="py-2 font-medium"></th>}
              </tr>
            </thead>
            <tbody>
              {departments.map((d) => (
                <tr key={d.id} className="border-b border-stone-100">
                  <td className="py-2">{d.name}</td>
                  <td className="py-2">{d.active ? "Active" : "Inactive"}</td>
                  {canWrite && (
                    <td className="py-2 text-right">
                      <form action={setDepartmentActive.bind(null, d.id, !d.active)}>
                        <button type="submit" className="text-xs text-amber-700 hover:underline">
                          {d.active ? "Deactivate" : "Activate"}
                        </button>
                      </form>
                    </td>
                  )}
                </tr>
              ))}
              {departments.length === 0 && (
                <tr><td colSpan={3} className="py-4 text-stone-500">No departments yet.</td></tr>
              )}
            </tbody>
          </table>
          {canWrite && (
            <form action={createDepartment} className="flex items-end gap-2">
              <div className="flex-1">
                <label className="block text-xs mb-1">New department</label>
                <input name="name" required className={inputClass()} placeholder="e.g. Quality Control" />
              </div>
              <button type="submit" className={buttonClass()}>Add</button>
            </form>
          )}
        </div>

        <div>
          <SectionTitle>Positions</SectionTitle>
          <table className="w-full text-sm mb-6">
            <thead>
              <tr className="text-left text-stone-500 border-b border-stone-200">
                <th className="py-2 font-medium">Name</th>
                <th className="py-2 font-medium">Status</th>
                {canWrite && <th className="py-2 font-medium"></th>}
              </tr>
            </thead>
            <tbody>
              {positions.map((p) => (
                <tr key={p.id} className="border-b border-stone-100">
                  <td className="py-2">{p.name}</td>
                  <td className="py-2">{p.active ? "Active" : "Inactive"}</td>
                  {canWrite && (
                    <td className="py-2 text-right">
                      <form action={setPositionActive.bind(null, p.id, !p.active)}>
                        <button type="submit" className="text-xs text-amber-700 hover:underline">
                          {p.active ? "Deactivate" : "Activate"}
                        </button>
                      </form>
                    </td>
                  )}
                </tr>
              ))}
              {positions.length === 0 && (
                <tr><td colSpan={3} className="py-4 text-stone-500">No positions yet.</td></tr>
              )}
            </tbody>
          </table>
          {canWrite && (
            <form action={createPosition} className="flex items-end gap-2">
              <div className="flex-1">
                <label className="block text-xs mb-1">New position</label>
                <input name="name" required className={inputClass()} placeholder="e.g. Supervisor" />
              </div>
              <button type="submit" className={buttonClass()}>Add</button>
            </form>
          )}
        </div>
      </div>
    </Shell>
  );
}
