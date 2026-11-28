import Link from "next/link";
import { requireSession } from "@/lib/auth";
import { hasAccess } from "@/lib/permissions";
import { Shell } from "../_components/Shell";

const SECTIONS = [
  { href: "/hr/workers", title: "Workers", desc: "Add workers (Super approval), deactivation requests" },
  { href: "/hr/agents", title: "Agents", desc: "Agency partners (Super approval)" },
  {
    href: "/hr/departments",
    title: "Departments & Positions",
    desc: "Super-managed lookup lists used on worker records",
    module: "workersAgents" as const,
  },
  {
    href: "/hr/attendance",
    title: "Attendance",
    desc: "Daily grid: 9-state attendance + overtime. Sections mark their own team; Office confirms.",
  },
  // Payroll is Super-only (v2) — see hr/payroll/page.tsx.
  { href: "/hr/payroll", title: "Payroll", desc: "Monthly runs, payslips, agent statements", module: "payroll" as const },
];

export default async function HrPage() {
  const session = await requireSession();
  if (!hasAccess(session.role, "workersAgents") && !hasAccess(session.role, "attendance")) {
    throw new Error("No permission.");
  }
  const sections = SECTIONS.filter((s) => !s.module || hasAccess(session.role, s.module));

  return (
    <Shell title="HR">
      <ul className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {sections.map((s) => (
          <li key={s.href}>
            <Link
              href={s.href}
              className="block rounded-lg border border-stone-200 bg-white px-4 py-3 hover:border-amber-400 hover:shadow-sm transition-colors"
            >
              <p className="text-sm font-medium">{s.title}</p>
              <p className="text-xs text-stone-500">{s.desc}</p>
            </Link>
          </li>
        ))}
      </ul>
    </Shell>
  );
}
