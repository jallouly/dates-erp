import Link from "next/link";
import { requireSession } from "@/lib/auth";
import { requireAccess } from "@/lib/permissions";
import { Shell } from "../_components/Shell";
import { reportsFor } from "./config";

export default async function ReportsPage() {
  const session = await requireSession();
  requireAccess(session.role, "reports");
  const reports = reportsFor(session.role);

  return (
    <Shell title="Reports">
      <ul className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {reports.map((r) => (
          <li key={r.slug}>
            <Link
              href={`/reports/${r.slug}`}
              className="block rounded-lg border border-stone-200 bg-white px-4 py-3 hover:border-amber-400 hover:shadow-sm transition-colors"
            >
              <p className="text-sm font-medium">{r.title}</p>
              <p className="text-xs text-stone-500">{r.desc}</p>
            </Link>
          </li>
        ))}
      </ul>
    </Shell>
  );
}
