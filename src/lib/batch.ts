import type { Prisma } from "@prisma/client";

type Tx = Prisma.TransactionClient;

const KIND_PREFIX = { RAW: "RAW", SORTED: "SRT", FINISHED: "FIN" } as const;

function yyyymmdd(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}${m}${d}`;
}

/** Next batch code in the spec's RAW/SRT/FIN-YYYYMMDD-### format (section 4). */
export async function nextBatchCode(
  tx: Tx,
  kind: keyof typeof KIND_PREFIX,
  date: Date = new Date()
): Promise<string> {
  const prefix = `${KIND_PREFIX[kind]}-${yyyymmdd(date)}-`;
  const existing = await tx.batch.count({ where: { code: { startsWith: prefix } } });
  return `${prefix}${String(existing + 1).padStart(3, "0")}`;
}

export function addMonths(date: Date, months: number): Date {
  const out = new Date(date);
  out.setMonth(out.getMonth() + months);
  return out;
}
