"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/lib/db";
import { requireSession } from "@/lib/auth";
import { requireOfficeOrSuper } from "@/lib/permissions";
import type { Role } from "@/lib/enums";
import { CUSTOMER_ID_PREFIX } from "@/lib/enums";
import { nextSequentialId } from "@/lib/sequentialId";
import { logAudit } from "@/lib/audit";
import { withError, friendlyError } from "@/lib/forms";

// v2: customers move to Office/Super-only management (were previously
// created inline by Sales on the spot). Office edits/deactivations still go
// through Super approval (spec 2.6); Super — being the approver anyway —
// edits/deactivates directly instead of approving its own requests.
function requireCustomerAccess(role: Role) {
  requireOfficeOrSuper(role);
}

const createSchema = z.object({
  name: z.string().trim().min(1),
  phone: z.string().trim().optional(),
  notes: z.string().trim().optional(),
  salesmanWorkerId: z.string().optional(),
});

export async function createCustomer(formData: FormData) {
  const session = await requireSession();
  requireCustomerAccess(session.role);

  let errMsg: string | null = null;
  try {
    const p = createSchema.parse({
      name: formData.get("name"),
      phone: formData.get("phone") || undefined,
      notes: formData.get("notes") || undefined,
      salesmanWorkerId: formData.get("salesmanWorkerId") || undefined,
    });
    await db.$transaction(async (tx) => {
      const customerId = await nextSequentialId(tx, "customerSeq", CUSTOMER_ID_PREFIX);
      const customer = await tx.customer.create({
        data: {
          customerId,
          name: p.name,
          phone: p.phone || null,
          notes: p.notes || null,
          salesmanWorkerId: p.salesmanWorkerId || null,
        },
      });
      await logAudit(tx, {
        userId: session.userId,
        action: "CREATE",
        entityType: "Customer",
        entityId: customer.id,
        after: { ...p, customerId },
      });
    });
  } catch (err) {
    errMsg = err instanceof Error ? err.message : "Failed to create customer.";
  }

  if (errMsg) redirect(withError("/customers", errMsg));
  revalidatePath("/customers");
  redirect("/customers");
}

const editSchema = z.object({
  name: z.string().trim().min(1),
  phone: z.string().trim().optional(),
  notes: z.string().trim().optional(),
  salesmanWorkerId: z.string().optional(),
});

// Super's direct edit — no approval request, applies immediately.
export async function editCustomerDirect(customerId: string, formData: FormData) {
  const session = await requireSession();
  if (session.role !== "SUPER") throw new Error("No permission.");

  let errMsg: string | null = null;
  try {
    const after = editSchema.parse({
      name: formData.get("name"),
      phone: formData.get("phone") || undefined,
      notes: formData.get("notes") || undefined,
      salesmanWorkerId: formData.get("salesmanWorkerId") || undefined,
    });
    await db.$transaction(async (tx) => {
      await tx.customer.update({
        where: { id: customerId },
        data: {
          name: after.name,
          phone: after.phone || null,
          notes: after.notes || null,
          salesmanWorkerId: after.salesmanWorkerId || null,
        },
      });
      await logAudit(tx, {
        userId: session.userId,
        action: "EDIT",
        entityType: "Customer",
        entityId: customerId,
        after,
      });
    });
  } catch (err) {
    errMsg = friendlyError(err, "Failed to save changes.");
  }

  if (errMsg) redirect(withError("/customers", errMsg));
  revalidatePath("/customers");
}

// Office's path — still goes through Super approval (spec 2.6).
export async function requestEditCustomer(customerId: string, formData: FormData) {
  const session = await requireSession();
  requireCustomerAccess(session.role);

  let errMsg: string | null = null;
  try {
    const after = editSchema.parse({
      name: formData.get("name"),
      phone: formData.get("phone") || undefined,
      notes: formData.get("notes") || undefined,
      salesmanWorkerId: formData.get("salesmanWorkerId") || undefined,
    });
    const customer = await db.customer.findUniqueOrThrow({ where: { id: customerId } });
    const pending = await db.approvalRequest.findFirst({
      where: { kind: "CUSTOMER_EDIT", entityId: customerId, status: "PENDING" },
    });
    if (pending) throw new Error("An edit request is already pending for this customer.");

    await db.$transaction(async (tx) => {
      await tx.approvalRequest.create({
        data: {
          kind: "CUSTOMER_EDIT",
          entityType: "Customer",
          entityId: customerId,
          requestedById: session.userId,
          beforeJson: JSON.stringify({
            name: customer.name,
            phone: customer.phone,
            notes: customer.notes,
            salesmanWorkerId: customer.salesmanWorkerId,
          }),
          afterJson: JSON.stringify({
            name: after.name,
            phone: after.phone ?? null,
            notes: after.notes ?? null,
            salesmanWorkerId: after.salesmanWorkerId ?? null,
          }),
        },
      });
      await logAudit(tx, {
        userId: session.userId,
        action: "REQUEST_EDIT",
        entityType: "Customer",
        entityId: customerId,
        after,
      });
    });
  } catch (err) {
    errMsg = err instanceof Error ? err.message : "Failed to request edit.";
  }

  if (errMsg) redirect(withError("/customers", errMsg));
  revalidatePath("/customers");
  redirect("/customers");
}

// Super's direct deactivate/reactivate — same no-approval reasoning as edit.
export async function setCustomerActive(customerId: string, active: boolean) {
  const session = await requireSession();
  if (session.role !== "SUPER") throw new Error("No permission.");

  await db.$transaction(async (tx) => {
    await tx.customer.update({ where: { id: customerId }, data: { active } });
    await logAudit(tx, {
      userId: session.userId,
      action: active ? "ACTIVATE" : "DEACTIVATE",
      entityType: "Customer",
      entityId: customerId,
    });
  });
  revalidatePath("/customers");
}

export async function requestDeactivateCustomer(customerId: string) {
  const session = await requireSession();
  requireCustomerAccess(session.role);

  const pending = await db.approvalRequest.findFirst({
    where: { kind: "CUSTOMER_DEACTIVATE", entityId: customerId, status: "PENDING" },
  });
  if (pending) throw new Error("A deactivation request is already pending.");

  await db.$transaction(async (tx) => {
    await tx.approvalRequest.create({
      data: {
        kind: "CUSTOMER_DEACTIVATE",
        entityType: "Customer",
        entityId: customerId,
        requestedById: session.userId,
        beforeJson: JSON.stringify({ active: true }),
        afterJson: JSON.stringify({ active: false }),
      },
    });
    await logAudit(tx, {
      userId: session.userId,
      action: "REQUEST_DEACTIVATE",
      entityType: "Customer",
      entityId: customerId,
    });
  });
  revalidatePath("/customers");
}
