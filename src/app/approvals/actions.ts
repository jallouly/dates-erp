"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/lib/db";
import { requireSession } from "@/lib/auth";
import { canDecideApproval } from "@/lib/permissions";
import { executeApproval } from "@/lib/approvals";
import { logAudit } from "@/lib/audit";
import { withError } from "@/lib/forms";
import type { ApprovalKind } from "@/lib/enums";

const decisionSchema = z.object({
  decision: z.enum(["APPROVED", "REJECTED"]),
  note: z.string().trim().optional(),
});

export async function decideApproval(requestId: string, formData: FormData) {
  const session = await requireSession();

  let errMsg: string | null = null;
  try {
    const { decision, note } = decisionSchema.parse({
      decision: formData.get("decision"),
      note: formData.get("note") || undefined,
    });

    await db.$transaction(async (tx) => {
      const request = await tx.approvalRequest.findUniqueOrThrow({ where: { id: requestId } });
      if (request.status !== "PENDING") throw new Error("Request already decided.");
      // v2: Office can decide attendance-confirmation requests only —
      // everything else stays Super-only. Checked per-request (not just at
      // the page level) since this is the actual write path.
      if (!canDecideApproval(session.role, request.kind as ApprovalKind)) {
        throw new Error("You cannot decide this request.");
      }

      if (decision === "APPROVED") {
        await executeApproval(tx, request, session.userId);
      }
      await tx.approvalRequest.update({
        where: { id: requestId },
        data: {
          status: decision,
          decidedById: session.userId,
          decidedAt: new Date(),
          decisionNote: note || null,
        },
      });
      await logAudit(tx, {
        userId: session.userId,
        action: decision === "APPROVED" ? "APPROVE" : "REJECT",
        entityType: request.entityType,
        entityId: request.entityId,
        before: { approvalRequestId: request.id, kind: request.kind },
        after: { decision, note },
      });
    });
  } catch (err) {
    errMsg = err instanceof Error ? err.message : "Failed to decide request.";
  }

  if (errMsg) redirect(withError("/approvals", errMsg));
  revalidatePath("/approvals");
  redirect("/approvals");
}
