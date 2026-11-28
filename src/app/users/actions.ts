"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/lib/db";
import { requireSession } from "@/lib/auth";
import { requireSuperOffice } from "@/lib/permissions";
import { hashPassword } from "@/lib/password";
import { roleSchema } from "@/lib/enums";
import { logAudit } from "@/lib/audit";
import { withError } from "@/lib/forms";

// Spec 12: strong password rules.
const passwordSchema = z
  .string()
  .min(10, "Password must be at least 10 characters.")
  .regex(/[a-z]/, "Password needs a lowercase letter.")
  .regex(/[A-Z]/, "Password needs an uppercase letter.")
  .regex(/[0-9]/, "Password needs a digit.");

const createSchema = z.object({
  username: z.string().trim().min(3),
  password: passwordSchema,
  role: roleSchema,
  workerId: z.string().optional(),
});

export async function createUser(formData: FormData) {
  const session = await requireSession();
  requireSuperOffice(session.role);

  let errMsg: string | null = null;
  try {
    const p = createSchema.parse({
      username: formData.get("username"),
      password: formData.get("password"),
      role: formData.get("role"),
      workerId: formData.get("workerId") || undefined,
    });
    const passwordHash = await hashPassword(p.password);
    await db.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: {
          username: p.username,
          passwordHash,
          role: p.role,
          workerId: p.workerId || null,
        },
      });
      await logAudit(tx, {
        userId: session.userId,
        action: "CREATE",
        entityType: "User",
        entityId: user.id,
        after: { username: p.username, role: p.role, workerId: p.workerId ?? null },
      });
    });
  } catch (err) {
    errMsg = err instanceof Error ? err.message : "Failed to create user.";
  }

  if (errMsg) redirect(withError("/users", errMsg));
  revalidatePath("/users");
  redirect("/users");
}

export async function resetPassword(userId: string, formData: FormData) {
  const session = await requireSession();
  requireSuperOffice(session.role);

  let errMsg: string | null = null;
  try {
    const password = passwordSchema.parse(formData.get("password"));
    const passwordHash = await hashPassword(password);
    await db.$transaction(async (tx) => {
      await tx.user.update({ where: { id: userId }, data: { passwordHash } });
      await logAudit(tx, {
        userId: session.userId,
        action: "RESET_PASSWORD",
        entityType: "User",
        entityId: userId,
      });
    });
  } catch (err) {
    errMsg = err instanceof Error ? err.message : "Failed to reset password.";
  }

  if (errMsg) redirect(withError("/users", errMsg));
  revalidatePath("/users");
  redirect("/users");
}

export async function setUserActive(userId: string, active: boolean) {
  const session = await requireSession();
  requireSuperOffice(session.role);
  if (userId === session.userId) throw new Error("You cannot deactivate your own account.");

  await db.$transaction(async (tx) => {
    await tx.user.update({ where: { id: userId }, data: { active } });
    await logAudit(tx, {
      userId: session.userId,
      action: active ? "ACTIVATE" : "DEACTIVATE",
      entityType: "User",
      entityId: userId,
    });
  });
  revalidatePath("/users");
}
