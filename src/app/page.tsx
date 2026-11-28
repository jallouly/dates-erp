import Link from "next/link";
import { requireSession } from "@/lib/auth";
import { db } from "@/lib/db";
import { MODULES, hasAccess, type Module } from "@/lib/permissions";
import { OFFICE_DECIDABLE_APPROVAL_KINDS } from "@/lib/enums";
import { logoutAction } from "./actions";

const MODULE_LABELS: Record<Module, string> = {
  catalog: "Catalog",
  rawPurchases: "Purchasing",
  sortingEntries: "Sorting",
  packingEntries: "Packing",
  sales: "Sales",
  deliveriesTransfers: "Logistics",
  returns: "Returns",
  stock: "Stock",
  stockCounts: "Stock Counts",
  workersAgents: "Workers & Agents",
  attendance: "Attendance",
  payroll: "Payroll",
  reports: "Reports",
  approvalsInbox: "Approvals Inbox",
  auditLog: "Audit Log",
  userAccounts: "User Accounts",
};

const MODULE_ICONS: Record<Module, string> = {
  catalog: "📦",
  rawPurchases: "🚚",
  sortingEntries: "🔀",
  packingEntries: "🎁",
  sales: "💰",
  deliveriesTransfers: "🚛",
  returns: "↩️",
  stock: "🏬",
  stockCounts: "🔢",
  workersAgents: "👷",
  attendance: "🗓️",
  payroll: "💵",
  reports: "📊",
  approvalsInbox: "✅",
  auditLog: "🔍",
  userAccounts: "👤",
};

const MODULE_HREF: Record<Module, string> = {
  catalog: "/catalog",
  rawPurchases: "/purchasing",
  sortingEntries: "/sorting",
  packingEntries: "/packing",
  sales: "/sales",
  deliveriesTransfers: "/logistics",
  returns: "/returns",
  stock: "/stock",
  stockCounts: "/stock-counts",
  // Two distinct HR areas: the people records, and what those people did.
  // They must not both land on the /hr hub or they look like one module.
  workersAgents: "/hr/workers",
  attendance: "/hr/attendance",
  payroll: "/hr/payroll",
  reports: "/reports",
  approvalsInbox: "/approvals",
  auditLog: "/audit-log",
  userAccounts: "/users",
};

function AlertCard({
  title,
  items,
  href,
  tone,
}: {
  title: string;
  items: string[];
  href: string;
  tone: "amber" | "red" | "blue";
}) {
  if (items.length === 0) return null;
  const tones = {
    amber: "border-amber-300 dark:border-amber-900 bg-amber-50 dark:bg-amber-950 text-amber-800 dark:text-amber-300",
    red: "border-red-300 dark:border-red-900 bg-red-50 dark:bg-red-950 text-red-800 dark:text-red-300",
    blue: "border-blue-300 dark:border-blue-900 bg-blue-50 dark:bg-blue-950 text-blue-800 dark:text-blue-300",
  };
  return (
    <Link href={href} className={`block rounded-md border px-4 py-3 ${tones[tone]}`}>
      <p className="text-sm font-medium mb-1">{title}</p>
      <ul className="text-xs space-y-0.5">
        {items.slice(0, 5).map((it, i) => (
          <li key={i}>{it}</li>
        ))}
        {items.length > 5 && <li>… and {items.length - 5} more</li>}
      </ul>
    </Link>
  );
}

export default async function Home() {
  const session = await requireSession();
  const accessibleModules = MODULES.filter((mod) => hasAccess(session.role, mod));
  const role = session.role;

  // Alerts (spec section 9), scoped per role.
  const showLowStock = role === "SUPER" || role === "PURCHASING";
  const showExpiry = role === "SUPER" || role === "OFFICE" || role === "LOGISTICS";
  const showApprovals = role === "SUPER" || role === "OFFICE";
  const showReserved = role === "SUPER" || role === "LOGISTICS";

  const [settings, pendingApprovals, reservedSales, stockTotals, catalogItems, expiring] =
    await Promise.all([
      db.settings.findUnique({ where: { id: 1 } }),
      showApprovals
        ? db.approvalRequest.count({
            where: {
              status: "PENDING",
              ...(role === "OFFICE" ? { kind: { in: [...OFFICE_DECIDABLE_APPROVAL_KINDS] } } : {}),
            },
          })
        : 0,
      showReserved
        ? db.sale.findMany({ where: { status: "RESERVED" }, include: { customer: true } })
        : [],
      showLowStock
        ? db.stock.groupBy({
            by: ["itemKind", "rawTypeId", "sortedTypeId", "productModelId", "materialId"],
            _sum: { onHand: true },
          })
        : [],
      showLowStock
        ? Promise.all([
            db.rawType.findMany({ where: { active: true, minStock: { gt: 0 } } }),
            db.sortedType.findMany({ where: { active: true, minStock: { gt: 0 } } }),
            db.productModel.findMany({ where: { active: true, minStockMasterCartons: { gt: 0 } }, include: { boxSize: true } }),
            db.material.findMany({ where: { active: true, minStock: { gt: 0 } } }),
          ])
        : null,
      showExpiry
        ? db.batch.findMany({
            where: { kind: "FINISHED", expiryDate: { not: null }, stock: { some: { onHand: { gt: 0 } } } },
            include: { productModel: true },
          })
        : [],
    ]);

  const lowStock: string[] = [];
  if (showLowStock && catalogItems) {
    const [rawTypes, sortedTypes, models, materials] = catalogItems;
    const totalFor = (pred: (s: (typeof stockTotals)[number]) => boolean) =>
      stockTotals.filter(pred).reduce((sum, s) => sum + (s._sum.onHand ?? 0), 0);
    for (const rt of rawTypes) {
      const t = totalFor((s) => s.rawTypeId === rt.id);
      if (t <= rt.minStock) lowStock.push(`${rt.name}: ${t} ctn (min ${rt.minStock})`);
    }
    for (const st of sortedTypes) {
      const t = totalFor((s) => s.sortedTypeId === st.id);
      if (t <= st.minStock) lowStock.push(`${st.name}: ${t} ctn (min ${st.minStock})`);
    }
    for (const m of models) {
      // v2: Stock totals for FINISHED are in packets; minStockMasterCartons
      // is entered in cartons, so convert before comparing.
      const t = totalFor((s) => s.productModelId === m.id);
      const minPackets = m.minStockMasterCartons * m.boxSize.boxesPerMasterCarton;
      if (t <= minPackets) lowStock.push(`${m.name}: ${t} pkt (min ${minPackets} pkt)`);
    }
    for (const m of materials) {
      const t = totalFor((s) => s.materialId === m.id);
      if (t <= m.minStock) lowStock.push(`${m.name}: ${t} pcs (min ${m.minStock})`);
    }
  }

  const warningDays = settings?.expiryWarningDays ?? 60;
  const cutoff = new Date();
  cutoff.setDate(cutoff.getDate() + warningDays);
  const expiryAlerts = (expiring as { code: string; expiryDate: Date | null; productModel: { name: string } | null }[])
    .filter((b) => b.expiryDate && b.expiryDate <= cutoff)
    .map((b) => `${b.code} (${b.productModel?.name}) expires ${b.expiryDate!.toISOString().slice(0, 10)}`);

  return (
    <div className="min-h-screen bg-stone-100">
      <header className="bg-gradient-to-r from-amber-900 to-amber-800 text-amber-50 shadow-md">
        <div className="px-6 py-5 flex items-center justify-between max-w-7xl mx-auto">
          <div className="flex items-center gap-3">
            <span className="text-3xl">🌴</span>
            <div>
              <h1 className="font-semibold text-xl leading-tight">Date Company System</h1>
              <p className="text-sm text-amber-200/90">
                Welcome, <span className="font-medium text-amber-100">{session.username}</span>
                <span className="mx-1.5 text-amber-400">·</span>
                <span className="text-xs uppercase tracking-wide rounded bg-amber-950/40 border border-amber-700 px-1.5 py-0.5">
                  {session.role}
                </span>
              </p>
            </div>
          </div>
          <form action={logoutAction}>
            <button
              type="submit"
              className="text-sm rounded-lg border border-amber-600 bg-amber-950/30 text-amber-100 px-4 py-2 hover:bg-amber-950/60 transition-colors"
            >
              Log out
            </button>
          </form>
        </div>
      </header>

      <main className="px-6 py-8 max-w-7xl mx-auto">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-8 empty:hidden">
          {showApprovals && pendingApprovals > 0 && (
            <AlertCard
              title="Pending approvals"
              items={[`${pendingApprovals} request${pendingApprovals === 1 ? "" : "s"} waiting for your decision`]}
              href="/approvals"
              tone="red"
            />
          )}
          {showReserved && reservedSales.length > 0 && (
            <AlertCard
              title="Reserved sales awaiting delivery"
              items={reservedSales.map((s) => `${s.customer.name} — ${s.createdAt.toISOString().slice(0, 10)}`)}
              href="/logistics"
              tone="blue"
            />
          )}
          {showLowStock && lowStock.length > 0 && (
            <AlertCard title="Low stock" items={lowStock} href="/stock" tone="amber" />
          )}
          {showExpiry && expiryAlerts.length > 0 && (
            <AlertCard title="Expiry watch" items={expiryAlerts} href="/logistics" tone="amber" />
          )}
        </div>

        <h2 className="text-xs font-semibold uppercase tracking-wider text-stone-500 mb-4">
          Modules
        </h2>
        <ul className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
          {accessibleModules.map((mod) => (
            <li key={mod}>
              <Link
                href={MODULE_HREF[mod]}
                className="rounded-xl border border-stone-200 bg-white px-4 py-5 text-sm font-medium block text-center hover:border-amber-400 hover:shadow-md hover:-translate-y-0.5 transition-all"
              >
                <span className="block text-3xl mb-2">{MODULE_ICONS[mod]}</span>
                {MODULE_LABELS[mod]}
              </Link>
            </li>
          ))}
        </ul>
      </main>
    </div>
  );
}
