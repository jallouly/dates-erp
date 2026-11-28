import Link from "next/link";
import { requireSession } from "@/lib/auth";
import { requireAccess, canActDirectly } from "@/lib/permissions";
import { db } from "@/lib/db";
import {
  Shell,
  SectionTitle,
  ErrorBanner,
  tableClass,
  theadRowClass,
  rowClass,
  thClass,
  fmtDate,
  fmtQty,
} from "../_components/Shell";
import { confirmTransfer, requestReservedQtyChange } from "./actions";

export default async function LogisticsPage({
  searchParams: searchParamsPromise,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const searchParams = await searchParamsPromise;
  const session = await requireSession();
  const level = requireAccess(session.role, "deliveriesTransfers");
  const canWrite = canActDirectly(level);
  // Sales sees only their own customers' delivery status (spec matrix).
  // v2: scoped by the logged-in user's linked salesman Worker, not by who
  // happened to create the record — a sale entered by Office on a
  // salesman's behalf must still show up for that salesman.
  const ownSalesOnly = level === "view-own-sales";
  const me = ownSalesOnly
    ? await db.user.findUnique({ where: { id: session.userId }, select: { workerId: true } })
    : null;

  const [pendingSales, transfers, settings, expiring] = await Promise.all([
    db.sale.findMany({
      where: {
        status: "RESERVED",
        ...(ownSalesOnly ? { salesmanWorkerId: me?.workerId ?? "__none__" } : {}),
      },
      orderBy: { createdAt: "asc" },
      include: { customer: true, location: true, lines: { include: { productModel: true, sortedType: true } } },
    }),
    ownSalesOnly
      ? Promise.resolve([])
      : db.transfer.findMany({
          orderBy: { createdAt: "desc" },
          take: 20,
          include: {
            fromLocation: true,
            toLocation: true,
            lines: {
              include: { },
            },
          },
        }),
    db.settings.findUnique({ where: { id: 1 } }),
    db.batch.findMany({
      where: {
        kind: "FINISHED",
        expiryDate: { not: null },
        stock: { some: { onHand: { gt: 0 } } },
      },
      include: { productModel: true, location: true, stock: true },
    }),
  ]);

  const pendingQtyChanges = new Set(
    (
      await db.approvalRequest.findMany({
        where: { kind: "RESERVED_QTY_CHANGE", status: "PENDING" },
        select: { entityId: true },
      })
    ).map((r) => r.entityId)
  );

  // Resolve item names for transfer lines (ids only on the line rows).
  const lineItems = await db.transferLine.findMany({
    where: { transferId: { in: transfers.map((t) => t.id) } },
    include: {},
  });
  const [rawTypes, sortedTypes, models, materials, batches] = await Promise.all([
    db.rawType.findMany(),
    db.sortedType.findMany(),
    db.productModel.findMany(),
    db.material.findMany(),
    db.batch.findMany({ select: { id: true, code: true } }),
  ]);
  const nameOf = (l: (typeof lineItems)[number]) =>
    rawTypes.find((x) => x.id === l.rawTypeId)?.name ??
    sortedTypes.find((x) => x.id === l.sortedTypeId)?.name ??
    models.find((x) => x.id === l.productModelId)?.name ??
    materials.find((x) => x.id === l.materialId)?.name ??
    l.itemKind;
  const batchCode = (id: string | null) => batches.find((b) => b.id === id)?.code ?? "—";

  const warningDays = settings?.expiryWarningDays ?? 60;
  const cutoff = new Date();
  cutoff.setDate(cutoff.getDate() + warningDays);
  const expiryWatch = expiring
    .filter((b) => b.expiryDate! <= cutoff)
    .map((b) => ({
      code: b.code,
      model: b.productModel?.name ?? "—",
      expiry: b.expiryDate!,
      onHand: b.stock.reduce((s, r) => s + r.onHand, 0),
    }))
    .sort((a, b) => a.expiry.getTime() - b.expiry.getTime());

  return (
    <Shell title="Logistics" badge={canWrite ? undefined : "View only"} wide>
      <ErrorBanner message={searchParams.error} />

      {canWrite && (
        <div className="mb-8">
          <Link href="/logistics/transfers/new" className="rounded-md bg-amber-700 text-white shadow-sm text-sm font-medium px-4 py-2 hover:opacity-90">
            + New transfer
          </Link>
        </div>
      )}

      <SectionTitle>Pending deliveries (reserved sales)</SectionTitle>
      <table className={`${tableClass} mb-10`}>
        <thead>
          <tr className={theadRowClass}>
            <th className={thClass()}>Date</th>
            <th className={thClass()}>Customer</th>
            <th className={thClass()}>Location</th>
            <th className={thClass()}>Lines</th>
            <th className={thClass()}></th>
          </tr>
        </thead>
        <tbody>
          {pendingSales.map((s) => (
            <tr key={s.id} className={rowClass}>
              <td className="py-2 align-top">{fmtDate(s.createdAt)}</td>
              <td className="py-2 align-top">{s.customer.name}</td>
              <td className="py-2 align-top">{s.location.name}</td>
              <td className="py-2 align-top">
                {s.lines.map((l) => (
                  <div key={l.id} className="flex items-center gap-2 mb-1">
                    <span>
                      {l.productModel?.name ?? `${l.sortedType?.name} (bulk)`} × {fmtQty(l.quantity)}
                    </span>
                    {canWrite &&
                      (pendingQtyChanges.has(l.id) ? (
                        <span className="text-xs text-stone-500">(qty change pending)</span>
                      ) : (
                        <form
                          action={requestReservedQtyChange.bind(null, l.id)}
                          className="flex items-center gap-1"
                        >
                          <input
                            name="newQuantity"
                            type="number"
                            min="0.01"
                            step="0.01"
                            placeholder="new qty"
                            className="w-20 rounded-md border border-stone-300 bg-transparent px-1.5 py-0.5 text-xs"
                          />
                          <button type="submit" className="text-xs text-amber-700 hover:underline">
                            Request change
                          </button>
                        </form>
                      ))}
                  </div>
                ))}
              </td>
              <td className="py-2 align-top text-right">
                {canWrite && (
                  <Link href={`/logistics/deliver/${s.id}`} className="text-xs text-amber-700 hover:underline">
                    Confirm delivery →
                  </Link>
                )}
              </td>
            </tr>
          ))}
          {pendingSales.length === 0 && (
            <tr><td colSpan={5} className="py-4 text-stone-500">No sales awaiting delivery.</td></tr>
          )}
        </tbody>
      </table>

      {!ownSalesOnly && (
        <>
          <SectionTitle>Transfers</SectionTitle>
          <div className="space-y-4 mb-10">
            {transfers.map((t) => {
              const tLines = lineItems.filter((l) => l.transferId === t.id);
              return (
                <div key={t.id} className="rounded-md border border-stone-200 bg-white p-4">
                  <div className="flex items-center justify-between mb-2">
                    <p className="text-sm font-medium">
                      {t.fromLocation.name} → {t.toLocation.name}
                      <span className="ml-2 text-xs text-stone-500">{fmtDate(t.createdAt)}</span>
                    </p>
                    <span className={`text-xs rounded px-1.5 py-0.5 ${t.status === "IN_TRANSIT" ? "bg-blue-100 dark:bg-blue-950 text-blue-700 dark:text-blue-400" : "bg-green-100 dark:bg-green-950 text-green-700 dark:text-green-400"}`}>
                      {t.status === "IN_TRANSIT" ? "In transit" : "Received"}
                    </span>
                  </div>
                  {t.status === "IN_TRANSIT" && canWrite ? (
                    <form action={confirmTransfer.bind(null, t.id)}>
                      <table className="w-full text-sm mb-3">
                        <thead>
                          <tr className={theadRowClass}>
                            <th className={thClass()}>Item</th>
                            <th className={thClass()}>Batch</th>
                            <th className={thClass()}>Sent</th>
                            <th className={thClass()}>Received</th>
                          </tr>
                        </thead>
                        <tbody>
                          {tLines.map((l) => (
                            <tr key={l.id} className={rowClass}>
                              <td className="py-1.5">{nameOf(l)}</td>
                              <td className="py-1.5 font-mono text-xs">{batchCode(l.batchId)}</td>
                              <td className="py-1.5">{fmtQty(l.quantitySent)}</td>
                              <td className="py-1.5">
                                <input
                                  name={`received.${l.id}`}
                                  type="number"
                                  min="0"
                                  max={l.quantitySent}
                                  step="0.01"
                                  defaultValue={l.quantitySent}
                                  className="w-24 rounded-md border border-stone-300 bg-transparent px-2 py-1 text-sm"
                                />
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                      <button type="submit" className="text-xs rounded-md bg-amber-700 text-white shadow-sm font-medium px-3 py-1.5 hover:opacity-90">
                        Confirm receipt
                      </button>
                      <span className="ml-2 text-xs text-stone-500">
                        Shortfalls become pending adjustments for Super office.
                      </span>
                    </form>
                  ) : (
                    <ul className="text-sm text-stone-600">
                      {tLines.map((l) => (
                        <li key={l.id}>
                          {nameOf(l)} ({batchCode(l.batchId)}): sent {fmtQty(l.quantitySent)}
                          {l.quantityReceived !== null && `, received ${fmtQty(l.quantityReceived)}`}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              );
            })}
            {transfers.length === 0 && <p className="text-sm text-stone-500">No transfers yet.</p>}
          </div>

          <SectionTitle>Expiry watch (within {warningDays} days)</SectionTitle>
          <table className={tableClass}>
            <thead>
              <tr className={theadRowClass}>
                <th className={thClass()}>Batch</th>
                <th className={thClass()}>Model</th>
                <th className={thClass()}>Expiry</th>
                <th className={thClass()}>On hand (packets)</th>
              </tr>
            </thead>
            <tbody>
              {expiryWatch.map((b) => (
                <tr key={b.code} className={rowClass}>
                  <td className="py-2 font-mono text-xs">{b.code}</td>
                  <td className="py-2">{b.model}</td>
                  <td className="py-2">{fmtDate(b.expiry)}</td>
                  <td className="py-2">{fmtQty(b.onHand)}</td>
                </tr>
              ))}
              {expiryWatch.length === 0 && (
                <tr><td colSpan={4} className="py-4 text-stone-500">Nothing close to expiry.</td></tr>
              )}
            </tbody>
          </table>
        </>
      )}
    </Shell>
  );
}
