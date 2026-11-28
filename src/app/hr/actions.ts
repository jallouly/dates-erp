"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/lib/db";
import { requireSession } from "@/lib/auth";
import { requireAccess, canActDirectly, requireSuperOffice, type Module } from "@/lib/permissions";
import type { Role } from "@/lib/enums";
import { ATTENDANCE_STATUSES, PAID_ATTENDANCE_STATUSES, HALF_PAID_ATTENDANCE_STATUSES } from "@/lib/enums";
import { logAudit } from "@/lib/audit";
import { withError, friendlyError } from "@/lib/forms";
import { nextEmployeeId } from "@/lib/workerId";

function requireHrWrite(role: Role, mod: Module) {
  if (!canActDirectly(requireAccess(role, mod))) {
    throw new Error("No permission.");
  }
}

// --- Departments & positions (Super-managed lookup lists, v2) -------------

export async function createDepartment(formData: FormData) {
  const session = await requireSession();
  requireSuperOffice(session.role);
  const name = z.string().trim().min(1).parse(formData.get("name"));
  await db.department.create({ data: { name } });
  revalidatePath("/hr/departments");
}

export async function setDepartmentActive(id: string, active: boolean) {
  const session = await requireSession();
  requireSuperOffice(session.role);
  await db.department.update({ where: { id }, data: { active } });
  revalidatePath("/hr/departments");
}

export async function createPosition(formData: FormData) {
  const session = await requireSession();
  requireSuperOffice(session.role);
  const name = z.string().trim().min(1).parse(formData.get("name"));
  await db.position.create({ data: { name } });
  revalidatePath("/hr/departments");
}

export async function setPositionActive(id: string, active: boolean) {
  const session = await requireSession();
  requireSuperOffice(session.role);
  await db.position.update({ where: { id }, data: { active } });
  revalidatePath("/hr/departments");
}

// --- Workers & agents (spec 5.7: add → pending Super approval) ------------

const workerSchema = z.object({
  name: z.string().trim().min(1),
  departmentId: z.string().trim().min(1),
  positionId: z.string().trim().min(1),
  employmentType: z.enum(["PERMANENT", "AGENCY"]),
  agentId: z.string().optional(),
  salaryType: z.enum(["MONTHLY", "DAILY"]),
  monthlySalary: z.coerce.number().min(0).optional(),
  dailyRate: z.coerce.number().min(0).optional(),
  commissionPct: z.coerce.number().min(0).max(100).optional(),
  phone: z.string().trim().optional(),
  joinDate: z.coerce.date(),
  shift: z.enum(["DAY", "NIGHT", "MIDSHIFT"]),
});

export async function createWorker(formData: FormData) {
  const session = await requireSession();
  requireHrWrite(session.role, "workersAgents");

  let errMsg: string | null = null;
  try {
    const p = workerSchema.parse({
      name: formData.get("name"),
      departmentId: formData.get("departmentId"),
      positionId: formData.get("positionId"),
      employmentType: formData.get("employmentType"),
      agentId: formData.get("agentId") || undefined,
      salaryType: formData.get("salaryType"),
      monthlySalary: formData.get("monthlySalary") || undefined,
      dailyRate: formData.get("dailyRate") || undefined,
      commissionPct: formData.get("commissionPct") || undefined,
      phone: formData.get("phone") || undefined,
      joinDate: formData.get("joinDate"),
      shift: formData.get("shift"),
    });
    if (p.employmentType === "AGENCY" && !p.agentId) {
      throw new Error("Agency workers need an agent.");
    }

    await db.$transaction(async (tx) => {
      const employeeId = await nextEmployeeId(
        tx,
        p.employmentType === "AGENCY"
          ? { employmentType: "AGENCY", agentId: p.agentId! }
          : { employmentType: "PERMANENT" }
      );
      // Created inactive; WORKER_ADD approval activates (spec 5.7).
      const worker = await tx.worker.create({
        data: {
          employeeId,
          name: p.name,
          departmentId: p.departmentId,
          positionId: p.positionId,
          employmentType: p.employmentType,
          agentId: p.agentId || null,
          salaryType: p.salaryType,
          monthlySalary: p.monthlySalary ?? null,
          dailyRate: p.dailyRate ?? null,
          commissionPct: p.commissionPct ?? null,
          phone: p.phone || null,
          joinDate: p.joinDate,
          shift: p.shift,
          active: false,
        },
      });
      await tx.approvalRequest.create({
        data: {
          kind: "WORKER_ADD",
          entityType: "Worker",
          entityId: worker.id,
          requestedById: session.userId,
          afterJson: JSON.stringify(p),
        },
      });
      await logAudit(tx, {
        userId: session.userId,
        action: "CREATE",
        entityType: "Worker",
        entityId: worker.id,
        after: p,
      });
    });
  } catch (err) {
    errMsg = err instanceof Error ? err.message : "Failed to create worker.";
  }

  if (errMsg) redirect(withError("/hr/workers", errMsg));
  revalidatePath("/hr/workers");
  redirect("/hr/workers");
}

export async function requestDeactivateWorker(workerId: string) {
  const session = await requireSession();
  requireHrWrite(session.role, "workersAgents");

  const worker = await db.worker.findUniqueOrThrow({ where: { id: workerId } });
  const existing = await db.approvalRequest.findFirst({
    where: { kind: "WORKER_DEACTIVATE", entityId: workerId, status: "PENDING" },
  });
  if (existing) throw new Error("A deactivation request is already pending.");

  await db.$transaction(async (tx) => {
    await tx.approvalRequest.create({
      data: {
        kind: "WORKER_DEACTIVATE",
        entityType: "Worker",
        entityId: workerId,
        requestedById: session.userId,
        beforeJson: JSON.stringify({ active: true, name: worker.name }),
        afterJson: JSON.stringify({ active: false }),
      },
    });
    await logAudit(tx, {
      userId: session.userId,
      action: "REQUEST_DEACTIVATE",
      entityType: "Worker",
      entityId: workerId,
    });
  });
  revalidatePath("/hr/workers");
}

const agentSchema = z.object({
  name: z.string().trim().min(1),
  phone: z.string().trim().optional(),
  // Employee-id prefix for workers sourced via this agency, e.g. "SHM".
  // Super-assigned, must be exactly 3 letters, unique across all agencies.
  codePrefix: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z]{3}$/, "Prefix must be exactly 3 letters."),
});

export async function createAgent(formData: FormData) {
  const session = await requireSession();
  requireHrWrite(session.role, "workersAgents");

  let errMsg: string | null = null;
  try {
    const p = agentSchema.parse({
      name: formData.get("name"),
      phone: formData.get("phone") || undefined,
      codePrefix: formData.get("codePrefix"),
    });
    await db.$transaction(async (tx) => {
      const agent = await tx.agent.create({
        data: { name: p.name, phone: p.phone || null, codePrefix: p.codePrefix, active: false },
      });
      await tx.approvalRequest.create({
        data: {
          kind: "AGENT_ADD",
          entityType: "Agent",
          entityId: agent.id,
          requestedById: session.userId,
          afterJson: JSON.stringify(p),
        },
      });
      await logAudit(tx, {
        userId: session.userId,
        action: "CREATE",
        entityType: "Agent",
        entityId: agent.id,
        after: p,
      });
    });
  } catch (err) {
    errMsg =
      err instanceof z.ZodError
        ? "Prefix must be exactly 3 letters."
        : friendlyError(err, "That prefix is already used by another agency — pick a different one.");
  }

  if (errMsg) redirect(withError("/hr/agents", errMsg));
  revalidatePath("/hr/agents");
}

// --- Attendance ------------------------------------------------------------
// v2: who can mark whom, and whether it posts immediately or needs approval,
// depends on role:
//   HR / SUPER    -> any active worker; same-day free, past-day -> Super
//                     approval (ATTENDANCE_EDIT) — unchanged from pre-v2.
//   OFFICE        -> Sales/Purchasing workers only (no dedicated marking
//                     screen of their own); posts immediately, any date —
//                     Office is the trusted confirmer, no loop-back needed.
//   SORTING/PACKING/LOGISTICS -> only their own department's workers; every
//                     submission is an ATTENDANCE_DAILY_ENTRY request,
//                     regardless of date — Office decides (see approvals.ts,
//                     canDecideApproval()).
const OFFICE_DIRECT_DEPARTMENTS = ["Sales", "Purchasing"];
const DEPT_ROLE_DEPARTMENT: Partial<Record<Role, string>> = {
  SORTING: "Sorting",
  PACKING: "Packing",
  LOGISTICS: "Logistics",
};

export async function attendanceWorkersFor(role: Role) {
  if (role === "HR" || role === "SUPER") {
    return db.worker.findMany({ where: { active: true } });
  }
  if (role === "OFFICE") {
    return db.worker.findMany({
      where: { active: true, department: { name: { in: OFFICE_DIRECT_DEPARTMENTS } } },
    });
  }
  const deptName = DEPT_ROLE_DEPARTMENT[role];
  if (!deptName) return [];
  return db.worker.findMany({ where: { active: true, department: { name: deptName } } });
}

export async function markAttendance(formData: FormData) {
  const session = await requireSession();
  requireHrWrite(session.role, "attendance");

  let errMsg: string | null = null;
  const dateStr = String(formData.get("date") ?? "");
  try {
    const date = z.coerce.date().parse(dateStr);
    const today = new Date().toISOString().slice(0, 10);
    const isToday = dateStr === today;
    if (dateStr > today) throw new Error("Cannot mark attendance for a future date.");

    const workers = await attendanceWorkersFor(session.role);
    const isHrOrSuper = session.role === "HR" || session.role === "SUPER";
    // Only the dept roles (Sorting/Packing/Logistics) always need approval.
    const alwaysPending = session.role in DEPT_ROLE_DEPARTMENT;
    // HR/SUPER: same-day posts free, past-day needs approval (unchanged).
    // Office: always posts directly (trusted, scoped to Sales/Purchasing).
    // Dept roles: never post directly, always pending.
    const directPost = isHrOrSuper ? isToday : !alwaysPending;

    await db.$transaction(async (tx) => {
      for (const w of workers) {
        const statusRaw = formData.get(`status.${w.id}`);
        if (statusRaw === null) continue; // row not submitted
        const status = z.enum(ATTENDANCE_STATUSES).parse(statusRaw);
        const overtimeHours = Number(formData.get(`overtime.${w.id}`) || 0);
        if (Number.isNaN(overtimeHours) || overtimeHours < 0) {
          throw new Error("Overtime hours must be ≥ 0.");
        }
        const remarksRaw = formData.get(`remarks.${w.id}`);
        const remarks = remarksRaw ? String(remarksRaw).trim() || null : null;

        const existing = await tx.attendance.findUnique({
          where: { workerId_date: { workerId: w.id, date } },
        });

        if (directPost) {
          if (existing) {
            await tx.attendance.update({
              where: { id: existing.id },
              data: { status, overtimeHours, remarks, markedByUserId: session.userId },
            });
          } else {
            await tx.attendance.create({
              data: { workerId: w.id, date, status, overtimeHours, remarks, markedByUserId: session.userId },
            });
          }
          continue;
        }

        // Approval path: past-day HR/Super edits (-> ATTENDANCE_EDIT, Super
        // decides) or any dept-role submission (-> ATTENDANCE_DAILY_ENTRY,
        // Office decides). Nothing changes until decided.
        const unchanged =
          existing &&
          existing.status === status &&
          existing.overtimeHours === overtimeHours &&
          existing.remarks === remarks;
        if (unchanged) continue;
        const kind = alwaysPending ? "ATTENDANCE_DAILY_ENTRY" : "ATTENDANCE_EDIT";
        // Not-yet-existing rows get a synthetic entityId keyed by worker+date
        // (not just "NEW") — a plain "NEW" made every not-yet-marked day for
        // the same worker look like the same pending request, so submitting
        // several different days in separate requests silently dropped all
        // but the first (see approvals.ts's matching "NEW:" prefix check).
        const entityId = existing?.id ?? `NEW:${w.id}:${dateStr}`;
        const pending = await tx.approvalRequest.findFirst({
          where: { kind, status: "PENDING", entityId },
        });
        if (pending) continue;
        await tx.approvalRequest.create({
          data: {
            kind,
            entityType: "Attendance",
            entityId,
            requestedById: session.userId,
            beforeJson: existing
              ? JSON.stringify({
                  status: existing.status,
                  overtimeHours: existing.overtimeHours,
                  remarks: existing.remarks,
                })
              : null,
            afterJson: JSON.stringify({
              workerId: w.id,
              workerName: w.name,
              date: dateStr,
              status,
              overtimeHours,
              remarks,
            }),
          },
        });
      }
      await logAudit(tx, {
        userId: session.userId,
        action: "MARK_ATTENDANCE",
        entityType: "Attendance",
        entityId: dateStr,
      });
    });
  } catch (err) {
    errMsg = err instanceof Error ? err.message : "Failed to mark attendance.";
  }

  const target = `/hr/attendance?date=${encodeURIComponent(dateStr)}`;
  if (errMsg) redirect(withError(target, errMsg));
  revalidatePath("/hr/attendance");
  redirect(target);
}

// --- Payroll (spec 5.7 formulas) ------------------------------------------

export async function runPayroll(formData: FormData) {
  const session = await requireSession();
  requireHrWrite(session.role, "payroll");

  let errMsg: string | null = null;
  try {
    const month = z.string().regex(/^\d{4}-\d{2}$/).parse(formData.get("month"));
    const existing = await db.payrollRun.findFirst({ where: { month } });
    if (existing) throw new Error(`Payroll for ${month} was already run.`);

    const start = new Date(`${month}-01T00:00:00.000Z`);
    const end = new Date(start);
    end.setUTCMonth(end.getUTCMonth() + 1);

    const [settings, workers, attendance] = await Promise.all([
      db.settings.findUniqueOrThrow({ where: { id: 1 } }),
      db.worker.findMany({ where: { active: true }, include: { agent: true } }),
      db.attendance.findMany({ where: { date: { gte: start, lt: end } } }),
    ]);

    await db.$transaction(async (tx) => {
      const run = await tx.payrollRun.create({
        data: { month, createdByUserId: session.userId },
      });

      const agentTotals = new Map<string, number>();
      for (const w of workers) {
        const days = attendance.filter((a) => a.workerId === w.id);
        // Pay treatment per status (confirmed): PRESENT/OFF_DAY/ANNUAL_LEAVE/
        // PUBLIC_HOLIDAY/MC = full paid day; HALF_DAY = half; everything
        // else (ABSENT, SICK_LEAVE, EMERGENCY_LEAVE) = unpaid, same as absent.
        const paidDays = days.filter((a) =>
          (PAID_ATTENDANCE_STATUSES as readonly string[]).includes(a.status)
        ).length;
        const halfPaidDays = days.filter((a) =>
          (HALF_PAID_ATTENDANCE_STATUSES as readonly string[]).includes(a.status)
        ).length;
        const unpaidDays = days.length - paidDays - halfPaidDays;
        const paidDayEquivalent = paidDays + halfPaidDays * 0.5;
        const overtimeHours = days.reduce((s, a) => s + a.overtimeHours, 0);
        const dailyRate = w.dailyRate ?? settings.defaultDailyRate;

        if (w.employmentType === "AGENCY") {
          // Grouped per agent: the company owes the agent (spec 5.7).
          if (w.agentId) {
            agentTotals.set(
              w.agentId,
              (agentTotals.get(w.agentId) ?? 0) + paidDayEquivalent * dailyRate
            );
          }
          continue;
        }

        let base = 0;
        let deductions = 0;
        if (w.salaryType === "MONTHLY") {
          base = w.monthlySalary ?? 0;
          deductions = unpaidDays * settings.absenceDeduction + halfPaidDays * (settings.absenceDeduction * 0.5);
        } else {
          base = paidDayEquivalent * dailyRate;
        }
        const overtimePay = overtimeHours * settings.overtimeRate;
        await tx.payslip.create({
          data: {
            payrollRunId: run.id,
            workerId: w.id,
            baseAmount: base,
            deductions,
            overtimePay,
            total: base - deductions + overtimePay,
          },
        });
      }

      for (const [agentId, totalOwed] of agentTotals) {
        await tx.agentStatement.create({
          data: { payrollRunId: run.id, agentId, totalOwed },
        });
      }

      await logAudit(tx, {
        userId: session.userId,
        action: "RUN_PAYROLL",
        entityType: "PayrollRun",
        entityId: run.id,
        after: { month },
      });
    });
  } catch (err) {
    errMsg = err instanceof Error ? err.message : "Failed to run payroll.";
  }

  if (errMsg) redirect(withError("/hr/payroll", errMsg));
  revalidatePath("/hr/payroll");
  redirect("/hr/payroll");
}
