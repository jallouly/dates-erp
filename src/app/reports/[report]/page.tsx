import { notFound } from "next/navigation";
import { requireSession } from "@/lib/auth";
import { requireAccess } from "@/lib/permissions";
import { db } from "@/lib/db";
import { itemLabel } from "@/lib/stock";
import {
  Shell,
  SectionTitle,
  inputClass,
  tableClass,
  theadRowClass,
  rowClass,
  thClass,
  fmtDate,
  fmtQty,
  fmtMoney,
} from "../../_components/Shell";
import { REPORTS } from "../config";

function T({ head, rows }: { head: string[]; rows: (string | number)[][] }) {
  return (
    <table className={`${tableClass} mb-8`}>
      <thead>
        <tr className={theadRowClass}>
          {head.map((h) => (
            <th key={h} className={thClass()}>{h}</th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((r, i) => (
          <tr key={i} className={rowClass}>
            {r.map((c, j) => (
              <td key={j} className="py-2">{c}</td>
            ))}
          </tr>
        ))}
        {rows.length === 0 && (
          <tr><td colSpan={head.length} className="py-4 text-stone-500">No data.</td></tr>
        )}
      </tbody>
    </table>
  );
}

export default async function ReportPage({
  params: paramsPromise,
  searchParams: searchParamsPromise,
}: {
  params: Promise<{ report: string }>;
  searchParams: Promise<{ month?: string; batch?: string }>;
}) {
  const params = await paramsPromise;
  const searchParams = await searchParamsPromise;
  const session = await requireSession();
  requireAccess(session.role, "reports");
  const def = REPORTS.find((r) => r.slug === params.report);
  if (!def || !def.roles.includes(session.role)) notFound();

  const body = await renderReport(params.report, session.role, session.userId, searchParams);
  return (
    <Shell title={def.title} backHref="/reports" backLabel="Reports" wide>
      {body}
    </Shell>
  );
}

async function renderReport(
  slug: string,
  role: string,
  userId: string,
  searchParams: { month?: string; batch?: string }
) {
  // v2: "own sales" scoping uses the logged-in user's linked salesman
  // Worker, not who happened to create the record — a sale entered by
  // Office on a salesman's behalf must still count as that salesman's own.
  const salesmanWorkerId =
    role === "SALES"
      ? (await db.user.findUnique({ where: { id: userId }, select: { workerId: true } }))?.workerId ??
        "__none__"
      : null;

  switch (slug) {
    case "stock": {
      const rows = await db.stock.findMany({
        where: { OR: [{ onHand: { not: 0 } }, { reserved: { not: 0 } }] },
        include: { rawType: true, sortedType: true, productModel: true, material: true, location: true, batch: true },
        orderBy: [{ itemKind: "asc" }],
      });
      return (
        <T
          head={["Family", "Item", "Location", "Batch", "On hand", "Reserved", "Available"]}
          rows={rows.map((r) => [
            r.itemKind,
            itemLabel(r),
            r.location.name,
            r.batch?.code ?? "—",
            fmtQty(r.onHand),
            fmtQty(r.reserved),
            fmtQty(r.onHand - r.reserved),
          ])}
        />
      );
    }

    case "sorting-yield": {
      const entries = await db.sortingEntry.findMany({
        include: { rawType: true, outputs: true },
        orderBy: { createdAt: "desc" },
      });
      const byType = new Map<string, { cartons: number; loss: number; entries: number; cartonWeightKg: number }>();
      for (const e of entries) {
        const t = byType.get(e.rawType.name) ?? { cartons: 0, loss: 0, entries: 0, cartonWeightKg: e.rawType.cartonWeightKg };
        t.cartons += e.cartonsTaken;
        t.loss += e.lossKg;
        t.entries++;
        byType.set(e.rawType.name, t);
      }
      return (
        <>
          <SectionTitle>Per raw type</SectionTitle>
          <T
            head={["Raw type", "Entries", "Cartons in", "Raw kg", "Loss kg", "Yield %"]}
            rows={[...byType.entries()].map(([name, t]) => {
              const rawKg = t.cartons * t.cartonWeightKg;
              return [name, t.entries, fmtQty(t.cartons), fmtQty(rawKg), fmtQty(t.loss), rawKg > 0 ? (((rawKg - t.loss) / rawKg) * 100).toFixed(1) : "—"];
            })}
          />
          <SectionTitle>Per entry</SectionTitle>
          <T
            head={["Date", "Raw type", "Cartons", "Loss kg", "Yield %"]}
            rows={entries.map((e) => [fmtDate(e.createdAt), e.rawType.name, fmtQty(e.cartonsTaken), fmtQty(e.lossKg), e.yieldPct.toFixed(1)])}
          />
        </>
      );
    }

    case "packing-waste": {
      const entries = await db.packingEntry.findMany({
        include: { productModel: true, damaged: { include: { material: true } } },
        orderBy: { createdAt: "desc" },
      });
      return (
        <T
          head={["Date", "Model", "MCs", "Waste kg", "Flagged", "Damaged materials"]}
          rows={entries.map((e) => [
            fmtDate(e.productionDate),
            e.productModel.name,
            fmtQty(e.masterCartonsProduced),
            fmtQty(e.wasteKg),
            e.wasteFlagged ? "⚠ over threshold" : "—",
            e.damaged.map((d) => `${d.material.name} ×${fmtQty(d.quantity)}`).join(", ") || "—",
          ])}
        />
      );
    }

    case "sales": {
      const sales = await db.sale.findMany({
        where: role === "SALES" ? { salesmanWorkerId } : undefined,
        include: { customer: true, salesman: true, lines: { include: { productModel: true, sortedType: true } } },
        orderBy: { createdAt: "desc" },
      });
      const agg = (key: (s: (typeof sales)[number]) => string) => {
        const m = new Map<string, { count: number; total: number }>();
        for (const s of sales.filter((x) => x.status !== "CANCELLED")) {
          const k = key(s);
          const v = m.get(k) ?? { count: 0, total: 0 };
          v.count++;
          v.total += s.lines.reduce((sum, l) => sum + l.quantity * l.unitPrice, 0);
          m.set(k, v);
        }
        return [...m.entries()].sort((a, b) => b[1].total - a[1].total);
      };
      const byProduct = new Map<string, { qty: number; total: number }>();
      for (const s of sales.filter((x) => x.status !== "CANCELLED"))
        for (const l of s.lines) {
          const k = l.productModel?.name ?? `${l.sortedType?.name} (bulk)`;
          const v = byProduct.get(k) ?? { qty: 0, total: 0 };
          v.qty += l.quantity;
          v.total += l.quantity * l.unitPrice;
          byProduct.set(k, v);
        }
      return (
        <>
          <SectionTitle>By customer</SectionTitle>
          <T head={["Customer", "Sales", "Total"]} rows={agg((s) => s.customer.name).map(([k, v]) => [k, v.count, fmtMoney(v.total)])} />
          <SectionTitle>By salesman</SectionTitle>
          <T head={["Salesman", "Sales", "Total"]} rows={agg((s) => s.salesman?.name ?? "—").map(([k, v]) => [k, v.count, fmtMoney(v.total)])} />
          <SectionTitle>By product</SectionTitle>
          <T head={["Product", "Quantity", "Total"]} rows={[...byProduct.entries()].map(([k, v]) => [k, fmtQty(v.qty), fmtMoney(v.total)])} />
        </>
      );
    }

    case "commissions": {
      // Delivered sales only (spec 5.4).
      const sales = await db.sale.findMany({
        where: {
          status: "DELIVERED",
          salesmanWorkerId: role === "SALES" ? salesmanWorkerId : { not: null },
        },
        include: { salesman: true, lines: true },
      });
      const byMan = new Map<string, { pct: number; total: number }>();
      for (const s of sales) {
        const name = s.salesman!.name;
        const v = byMan.get(name) ?? { pct: s.salesman!.commissionPct ?? 0, total: 0 };
        v.total += s.lines.reduce((sum, l) => sum + l.quantity * l.unitPrice, 0);
        byMan.set(name, v);
      }
      return (
        <T
          head={["Salesman", "Commission %", "Delivered sales total", "Commission"]}
          rows={[...byMan.entries()].map(([name, v]) => [name, `${v.pct}%`, fmtMoney(v.total), fmtMoney((v.pct / 100) * v.total)])}
        />
      );
    }

    case "attendance": {
      const month = searchParams.month ?? new Date().toISOString().slice(0, 7);
      const start = new Date(`${month}-01T00:00:00.000Z`);
      const end = new Date(start);
      end.setUTCMonth(end.getUTCMonth() + 1);
      const [workers, marks] = await Promise.all([
        db.worker.findMany({ orderBy: { name: "asc" } }),
        db.attendance.findMany({ where: { date: { gte: start, lt: end } } }),
      ]);
      return (
        <>
          <form method="GET" className="mb-6 flex items-end gap-3 max-w-xs">
            <div>
              <label className="block text-xs mb-1">Month</label>
              <input name="month" type="month" defaultValue={month} className={inputClass()} />
            </div>
            <button type="submit" className="rounded-md border border-stone-300 text-sm px-3 py-2">Load</button>
          </form>
          <T
            head={["Worker", "Present", "Absent", "Overtime h"]}
            rows={workers
              .map((w) => {
                const days = marks.filter((m) => m.workerId === w.id);
                const present = days.filter((d) => d.status === "PRESENT").length;
                const absent = days.filter((d) => d.status === "ABSENT").length;
                return [w.name, present, absent, fmtQty(days.reduce((s, d) => s + d.overtimeHours, 0))] as (string | number)[];
              })
              .filter((r) => Number(r[1]) + Number(r[2]) > 0)}
          />
        </>
      );
    }

    case "payroll": {
      const runs = await db.payrollRun.findMany({
        orderBy: { month: "desc" },
        include: { payslips: { include: { worker: true } }, agentStatements: { include: { agent: true } } },
      });
      return (
        <>
          {runs.map((run) => (
            <div key={run.id}>
              <SectionTitle>{run.month}</SectionTitle>
              <T
                head={["Worker", "Base", "Deductions", "Overtime", "Total"]}
                rows={run.payslips.map((p) => [p.worker.name, fmtMoney(p.baseAmount), fmtMoney(p.deductions), fmtMoney(p.overtimePay), fmtMoney(p.total)])}
              />
              {run.agentStatements.length > 0 && (
                <T head={["Agent", "Total owed"]} rows={run.agentStatements.map((s) => [s.agent.name, fmtMoney(s.totalOwed)])} />
              )}
            </div>
          ))}
          {runs.length === 0 && <p className="text-sm text-stone-500">No payroll runs yet.</p>}
        </>
      );
    }

    case "losses": {
      const [sorting, packing, writeOffs] = await Promise.all([
        db.sortingEntry.aggregate({ _sum: { lossKg: true } }),
        db.packingEntry.aggregate({ _sum: { wasteKg: true } }),
        db.stockMovement.findMany({
          where: { reason: { in: ["ADJUSTMENT", "RETURN_WRITEOFF"] }, qtyDelta: { lt: 0 } },
          include: { rawType: true, sortedType: true, productModel: true, material: true, location: true },
          orderBy: { createdAt: "desc" },
        }),
      ]);
      return (
        <>
          <div className="grid grid-cols-3 gap-3 mb-8 max-w-xl">
            {[
              ["Sorting loss", `${fmtQty(sorting._sum.lossKg ?? 0)} kg`],
              ["Packing waste", `${fmtQty(packing._sum.wasteKg ?? 0)} kg`],
              ["Write-off movements", String(writeOffs.length)],
            ].map(([k, v]) => (
              <div key={k} className="rounded-lg border border-stone-200 bg-white px-4 py-3">
                <p className="text-xs text-stone-500">{k}</p>
                <p className="text-lg font-semibold">{v}</p>
              </div>
            ))}
          </div>
          <SectionTitle>Write-offs and negative adjustments</SectionTitle>
          <T
            head={["Date", "Item", "Location", "Qty", "Note"]}
            rows={writeOffs.map((m) => [fmtDate(m.createdAt), itemLabel(m), m.location.name, fmtQty(m.qtyDelta), m.note ?? m.reason])}
          />
        </>
      );
    }

    case "expiry": {
      const batches = await db.batch.findMany({
        where: { kind: "FINISHED", expiryDate: { not: null } },
        include: { productModel: true, stock: true, location: true },
        orderBy: { expiryDate: "asc" },
      });
      return (
        <T
          head={["Batch", "Model", "Produced", "Expiry", "On hand (packets)"]}
          rows={batches
            .map((b) => ({ b, onHand: b.stock.reduce((s, r) => s + r.onHand, 0) }))
            .filter(({ onHand }) => onHand > 0)
            .map(({ b, onHand }) => [b.code, b.productModel?.name ?? "—", fmtDate(b.productionDate), fmtDate(b.expiryDate), fmtQty(onHand)])}
        />
      );
    }

    case "traceability": {
      const code = searchParams.batch?.trim();
      const batch = code
        ? await db.batch.findUnique({
            where: { code },
            include: {
              rawType: true,
              sortedType: true,
              productModel: true,
              location: true,
              parentLinks: { include: { parentBatch: { include: { rawType: true, sortedType: true } } } },
              childLinks: { include: { childBatch: { include: { sortedType: true, productModel: true } } } },
            },
          })
        : null;
      let supplierName: string | null = null;
      const grandParents: { code: string; name: string }[] = [];
      if (batch) {
        // Walk up: FIN → SRT → RAW → supplier (spec 4).
        const rootIds = batch.kind === "RAW" ? [batch.id] : batch.parentLinks.map((l) => l.parentBatchId);
        const parents = await db.batch.findMany({
          where: { id: { in: rootIds } },
          include: { parentLinks: { include: { parentBatch: { include: { rawType: true } } } } },
        });
        const rawIds = new Set<string>();
        for (const p of parents) {
          if (p.kind === "RAW") rawIds.add(p.id);
          for (const l of p.parentLinks) {
            rawIds.add(l.parentBatchId);
            grandParents.push({ code: l.parentBatch.code, name: l.parentBatch.rawType?.name ?? "raw" });
          }
        }
        const raws = await db.batch.findMany({ where: { id: { in: [...rawIds] } } });
        const supplierIds = raws.map((r) => r.supplierId).filter((x): x is string => Boolean(x));
        if (supplierIds.length > 0) {
          const suppliers = await db.supplier.findMany({ where: { id: { in: supplierIds } } });
          supplierName = suppliers.map((s) => s.name).join(", ");
        }
      }
      return (
        <>
          <form method="GET" className="mb-6 flex items-end gap-3 max-w-md">
            <div className="flex-1">
              <label className="block text-xs mb-1">Batch code</label>
              <input name="batch" defaultValue={code ?? ""} placeholder="e.g. FIN-20260701-001" className={inputClass()} />
            </div>
            <button type="submit" className="rounded-md border border-stone-300 text-sm px-3 py-2">Trace</button>
          </form>
          {code && !batch && <p className="text-sm text-red-600">No batch with code “{code}”.</p>}
          {batch && (
            <div className="space-y-4 text-sm">
              <div className="rounded-md border border-stone-200 bg-white p-4">
                <p className="font-mono text-xs mb-1">{batch.code}</p>
                <p className="font-medium">
                  {batch.rawType?.name ?? batch.sortedType?.name ?? batch.productModel?.name} ({batch.kind})
                </p>
                <p className="text-stone-500">
                  {batch.location.name}
                  {batch.receiveDate && ` · received ${fmtDate(batch.receiveDate)}`}
                  {batch.productionDate && ` · produced ${fmtDate(batch.productionDate)}`}
                  {batch.expiryDate && ` · expires ${fmtDate(batch.expiryDate)}`}
                </p>
              </div>
              {batch.parentLinks.length > 0 && (
                <p>
                  <span className="text-stone-500">Made from:</span>{" "}
                  {batch.parentLinks.map((l) => `${l.parentBatch.code} (${l.parentBatch.rawType?.name ?? l.parentBatch.sortedType?.name})`).join(", ")}
                </p>
              )}
              {grandParents.length > 0 && (
                <p>
                  <span className="text-stone-500">Raw origin:</span>{" "}
                  {grandParents.map((g) => `${g.code} (${g.name})`).join(", ")}
                </p>
              )}
              {supplierName && (
                <p>
                  <span className="text-stone-500">Supplier:</span> {supplierName}
                </p>
              )}
              {batch.childLinks.length > 0 && (
                <p>
                  <span className="text-stone-500">Used to make:</span>{" "}
                  {batch.childLinks.map((l) => `${l.childBatch.code} (${l.childBatch.sortedType?.name ?? l.childBatch.productModel?.name})`).join(", ")}
                </p>
              )}
            </div>
          )}
        </>
      );
    }

    default:
      notFound();
  }
}
