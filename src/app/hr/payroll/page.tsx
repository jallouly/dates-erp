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
  fmtMoney,
} from "../../_components/Shell";
import { runPayroll } from "../actions";

export default async function PayrollPage({
  searchParams: searchParamsPromise,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const searchParams = await searchParamsPromise;
  const session = await requireSession();
  const canWrite = canActDirectly(requireAccess(session.role, "payroll"));

  const runs = await db.payrollRun.findMany({
    orderBy: { month: "desc" },
    take: 12,
    include: {
      payslips: { include: { worker: true } },
      agentStatements: { include: { agent: true } },
    },
  });
  const defaultMonth = new Date().toISOString().slice(0, 7);

  return (
    <Shell title="Payroll" backHref="/hr" backLabel="HR" badge={canWrite ? undefined : "View only"} wide>
      <ErrorBanner message={searchParams.error} />

      {canWrite && (
        <form action={runPayroll} className="mb-10 flex items-end gap-3">
          <div>
            <label className="block text-xs mb-1">Month</label>
            <input name="month" type="month" defaultValue={defaultMonth} required className={inputClass()} />
          </div>
          <button type="submit" className={buttonClass()}>Run payroll</button>
        </form>
      )}

      {runs.map((run) => (
        <div key={run.id} className="mb-10">
          <SectionTitle>
            {run.month} — total payslips {fmtMoney(run.payslips.reduce((s, p) => s + p.total, 0))}
          </SectionTitle>
          <table className={`${tableClass} mb-4`}>
            <thead>
              <tr className={theadRowClass}>
                <th className={thClass()}>Worker</th>
                <th className={thClass()}>Base</th>
                <th className={thClass()}>Deductions</th>
                <th className={thClass()}>Overtime</th>
                <th className={thClass()}>Total</th>
              </tr>
            </thead>
            <tbody>
              {run.payslips.map((p) => (
                <tr key={p.id} className={rowClass}>
                  <td className="py-2">{p.worker.name}</td>
                  <td className="py-2">{fmtMoney(p.baseAmount)}</td>
                  <td className="py-2">{fmtMoney(p.deductions)}</td>
                  <td className="py-2">{fmtMoney(p.overtimePay)}</td>
                  <td className="py-2 font-medium">{fmtMoney(p.total)}</td>
                </tr>
              ))}
              {run.payslips.length === 0 && (
                <tr><td colSpan={5} className="py-3 text-stone-500">No permanent-worker payslips.</td></tr>
              )}
            </tbody>
          </table>
          {run.agentStatements.length > 0 && (
            <>
              <p className="text-xs font-medium text-stone-500 mb-2">Agent statements</p>
              <table className={tableClass}>
                <thead>
                  <tr className={theadRowClass}>
                    <th className={thClass()}>Agent</th>
                    <th className={thClass()}>Total owed</th>
                  </tr>
                </thead>
                <tbody>
                  {run.agentStatements.map((s) => (
                    <tr key={s.id} className={rowClass}>
                      <td className="py-2">{s.agent.name}</td>
                      <td className="py-2 font-medium">{fmtMoney(s.totalOwed)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </>
          )}
        </div>
      ))}
      {runs.length === 0 && <p className="text-sm text-stone-500">No payroll runs yet.</p>}
    </Shell>
  );
}
