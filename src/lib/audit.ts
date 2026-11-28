import type { Prisma } from "@prisma/client";

type Tx = Prisma.TransactionClient;

// Spec section 8: every create, edit request, approval, rejection, delivery
// confirmation, transfer, and login is recorded with before → after values.
export async function logAudit(
  tx: Tx,
  args: {
    userId: string;
    action: string;
    entityType: string;
    entityId: string;
    before?: unknown;
    after?: unknown;
  }
) {
  await tx.auditLog.create({
    data: {
      userId: args.userId,
      action: args.action,
      entityType: args.entityType,
      entityId: args.entityId,
      beforeJson: args.before === undefined ? null : JSON.stringify(args.before),
      afterJson: args.after === undefined ? null : JSON.stringify(args.after),
    },
  });
}
