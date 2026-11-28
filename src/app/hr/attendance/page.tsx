import { requireSession } from "@/lib/auth";
import { requireAccess, canActDirectly } from "@/lib/permissions";
import { db } from "@/lib/db";
import { ATTENDANCE_STATUSES } from "@/lib/enums";
import { Shell, ErrorBanner, inputClass, buttonClass } from "../../_components/Shell";
import { markAttendance, attendanceWorkersFor } from "../actions";

const STATUS_LABELS: Record<string, string> = {
  PRESENT: "Present",
  ABSENT: "Absent",
  HALF_DAY: "Half Day",
  OFF_DAY: "Off Day",
  ANNUAL_LEAVE: "Annual Leave",
  SICK_LEAVE: "Sick Leave",
  EMERGENCY_LEAVE: "Emergency Leave",
  PUBLIC_HOLIDAY: "Public Holiday",
  MC: "MC",
};
const SHIFT_LABELS: Record<string, string> = { DAY: "Day", NIGHT: "Night", MIDSHIFT: "Midshift" };
const SALARY_TYPE_LABELS: Record<string, string> = { MONTHLY: "Monthly", DAILY: "Daily" };

export default async function AttendancePage({
  searchParams: searchParamsPromise,
}: {
  searchParams: Promise<{ date?: string; error?: string }>;
}) {
  const searchParams = await searchParamsPromise;
  const session = await requireSession();
  const canWrite = canActDirectly(requireAccess(session.role, "attendance"));

  const today = new Date().toISOString().slice(0, 10);
  const dateStr = searchParams.date ?? today;
  const date = new Date(dateStr);
  const isPast = dateStr < today;
  const isDeptRole = session.role === "SORTING" || session.role === "PACKING" || session.role === "LOGISTICS";
  // v2: who's on this grid depends on role — see attendanceWorkersFor().
  const scopedWorkers = await attendanceWorkersFor(session.role);
  const workerIds = scopedWorkers.map((w) => w.id).sort();
  const [workers, marks] = await Promise.all([
    db.worker.findMany({
      where: { id: { in: workerIds } },
      orderBy: { name: "asc" },
      include: { department: true },
    }),
    db.attendance.findMany({ where: { date, workerId: { in: workerIds } } }),
  ]);
  const markByWorker = new Map(marks.map((m) => [m.workerId, m]));

  return (
    <Shell title="Attendance" backHref="/hr" backLabel="HR" badge={canWrite ? undefined : "View only"} wide>
      <ErrorBanner message={searchParams.error} />

      <form method="GET" className="mb-6 flex items-end gap-3">
        <div>
          <label className="block text-xs mb-1">Date</label>
          <input name="date" type="date" defaultValue={dateStr} max={today} className={inputClass()} />
        </div>
        <button type="submit" className="rounded-md border border-stone-300 text-sm px-3 py-2 hover:bg-stone-100">
          Load day
        </button>
      </form>

      {isDeptRole && (
        <p className="mb-4 text-xs text-amber-700 dark:text-amber-400">
          Every entry here becomes a pending request until Office confirms it — nothing posts
          immediately.
        </p>
      )}
      {!isDeptRole && isPast && (
        <p className="mb-4 text-xs text-amber-700 dark:text-amber-400">
          This is a past day — changes become approval requests to Super office.
        </p>
      )}

      <form action={markAttendance}>
        <input type="hidden" name="date" value={dateStr} />
        <table className="w-full text-sm mb-6">
          <thead>
            <tr className="text-left text-stone-500 border-b border-stone-200">
              <th className="py-2 font-medium">Employee ID</th>
              <th className="py-2 font-medium">Name</th>
              <th className="py-2 font-medium">Department</th>
              <th className="py-2 font-medium">Shift</th>
              <th className="py-2 font-medium">Employment Type</th>
              <th className="py-2 font-medium">Attendance</th>
              <th className="py-2 font-medium">OT hours</th>
              <th className="py-2 font-medium">Remarks</th>
            </tr>
          </thead>
          <tbody>
            {workers.map((w) => {
              const mark = markByWorker.get(w.id);
              const value = mark?.status ?? "PRESENT";
              return (
                <tr key={w.id} className="border-b border-stone-100">
                  <td className="py-2 font-mono text-xs">{w.employeeId}</td>
                  <td className="py-2">{w.name}</td>
                  <td className="py-2">{w.department.name}</td>
                  <td className="py-2 text-xs text-stone-500">{SHIFT_LABELS[w.shift] ?? w.shift}</td>
                  <td className="py-2 text-xs text-stone-500">
                    {SALARY_TYPE_LABELS[w.salaryType] ?? w.salaryType}
                  </td>
                  <td className="py-2">
                    <select
                      name={`status.${w.id}`}
                      defaultValue={value}
                      disabled={!canWrite}
                      className="rounded-md border border-stone-300 bg-transparent px-2 py-1 text-sm"
                    >
                      {ATTENDANCE_STATUSES.map((s) => (
                        <option key={s} value={s}>{STATUS_LABELS[s]}</option>
                      ))}
                    </select>
                  </td>
                  <td className="py-2">
                    <input
                      name={`overtime.${w.id}`}
                      type="number"
                      min="0"
                      step="0.5"
                      defaultValue={mark?.overtimeHours ?? 0}
                      disabled={!canWrite}
                      className="w-24 rounded-md border border-stone-300 bg-transparent px-2 py-1 text-sm"
                    />
                  </td>
                  <td className="py-2">
                    <input
                      name={`remarks.${w.id}`}
                      type="text"
                      defaultValue={mark?.remarks ?? ""}
                      disabled={!canWrite}
                      className="w-32 rounded-md border border-stone-300 bg-transparent px-2 py-1 text-sm"
                    />
                  </td>
                </tr>
              );
            })}
            {workers.length === 0 && (
              <tr><td colSpan={8} className="py-4 text-stone-500">No active workers.</td></tr>
            )}
          </tbody>
        </table>
        {canWrite && workers.length > 0 && (
          <button type="submit" className={buttonClass()}>
            {isDeptRole || isPast ? "Submit for approval" : "Save attendance"}
          </button>
        )}
      </form>
    </Shell>
  );
}
