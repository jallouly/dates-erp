import type { Prisma, PrismaClient } from "@prisma/client";
import { COMPANY_EMPLOYEE_ID_PREFIX } from "./enums";

type Tx = PrismaClient | Prisma.TransactionClient;

// Generates the next employee id for a worker and atomically advances the
// relevant counter, inside the caller's transaction. Never reused, even
// across deactivated workers (nothing is hard-deleted, so this is safe to
// derive from an incrementing counter rather than a count() query).
export async function nextEmployeeId(
  tx: Tx,
  source: { employmentType: "PERMANENT" } | { employmentType: "AGENCY"; agentId: string }
): Promise<string> {
  if (source.employmentType === "PERMANENT") {
    const settings = await tx.settings.update({
      where: { id: 1 },
      data: { companyEmployeeSeq: { increment: 1 } },
    });
    const seq = settings.companyEmployeeSeq - 1;
    return `${COMPANY_EMPLOYEE_ID_PREFIX}${String(seq).padStart(3, "0")}`;
  }

  const agent = await tx.agent.update({
    where: { id: source.agentId },
    data: { nextSequence: { increment: 1 } },
  });
  const seq = agent.nextSequence - 1;
  return `${agent.codePrefix}${String(seq).padStart(3, "0")}`;
}
