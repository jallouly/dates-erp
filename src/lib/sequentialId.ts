import type { Prisma, PrismaClient } from "@prisma/client";

type Tx = PrismaClient | Prisma.TransactionClient;

// Generates the next auto-numbered ID (e.g. CUS0001, SUP0001) and atomically
// advances the relevant Settings counter, inside the caller's transaction.
// Never reused, even across deactivated records — nothing is hard-deleted,
// so deriving from an incrementing counter is safe (same pattern as
// src/lib/workerId.ts's nextEmployeeId).
export async function nextSequentialId(
  tx: Tx,
  counterField: "customerSeq" | "supplierSeq",
  prefix: string
): Promise<string> {
  const settings = await tx.settings.update({
    where: { id: 1 },
    data: { [counterField]: { increment: 1 } },
  });
  const seq = (settings[counterField] as number) - 1;
  return `${prefix}${String(seq).padStart(4, "0")}`;
}
