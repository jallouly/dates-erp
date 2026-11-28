"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/lib/db";
import { requireSession } from "@/lib/auth";
import { requireSuperOffice } from "@/lib/permissions";
import { logAudit } from "@/lib/audit";

const settingsSchema = z.object({
  overtimeRate: z.coerce.number().min(0),
  absenceDeduction: z.coerce.number().min(0),
  defaultDailyRate: z.coerce.number().min(0),
  packingWasteThresholdKg: z.coerce.number().min(0),
  expiryWarningDays: z.coerce.number().int().min(1),
});

export async function updateSettings(formData: FormData) {
  const session = await requireSession();
  requireSuperOffice(session.role);

  const p = settingsSchema.parse({
    overtimeRate: formData.get("overtimeRate"),
    absenceDeduction: formData.get("absenceDeduction"),
    defaultDailyRate: formData.get("defaultDailyRate"),
    packingWasteThresholdKg: formData.get("packingWasteThresholdKg"),
    expiryWarningDays: formData.get("expiryWarningDays"),
  });

  await db.$transaction(async (tx) => {
    const before = await tx.settings.findUnique({ where: { id: 1 } });
    await tx.settings.upsert({ where: { id: 1 }, update: p, create: { id: 1, ...p } });
    await logAudit(tx, {
      userId: session.userId,
      action: "UPDATE",
      entityType: "Settings",
      entityId: "1",
      before: before ?? undefined,
      after: p,
    });
  });
  revalidatePath("/settings");
}
