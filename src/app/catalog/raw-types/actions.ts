"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/lib/db";
import { requireSession } from "@/lib/auth";
import { requireSuperOffice } from "@/lib/permissions";
import { withError, friendlyError } from "@/lib/forms";

const rawTypeSchema = z.object({
  name: z.string().trim().min(1),
  code: z.string().trim().min(1),
  cartonWeightKg: z.coerce.number().positive(),
  minStock: z.coerce.number().min(0),
});

export async function createRawType(formData: FormData) {
  const session = await requireSession();
  requireSuperOffice(session.role);

  let errMsg: string | null = null;
  try {
    const parsed = rawTypeSchema.parse({
      name: formData.get("name"),
      code: formData.get("code"),
      cartonWeightKg: formData.get("cartonWeightKg"),
      minStock: formData.get("minStock"),
    });
    await db.rawType.create({ data: parsed });
  } catch (err) {
    errMsg = friendlyError(err, "That code is already used by another raw type — pick a different one.");
  }

  if (errMsg) redirect(withError("/catalog/raw-types", errMsg));
  revalidatePath("/catalog/raw-types");
}

export async function editRawType(id: string, formData: FormData) {
  const session = await requireSession();
  requireSuperOffice(session.role);

  let errMsg: string | null = null;
  try {
    const parsed = rawTypeSchema.parse({
      name: formData.get("name"),
      code: formData.get("code"),
      cartonWeightKg: formData.get("cartonWeightKg"),
      minStock: formData.get("minStock"),
    });
    await db.rawType.update({ where: { id }, data: parsed });
  } catch (err) {
    errMsg = friendlyError(err, "That code is already used by another raw type — pick a different one.");
  }

  if (errMsg) redirect(withError("/catalog/raw-types", errMsg));
  revalidatePath("/catalog/raw-types");
}

export async function setRawTypeActive(id: string, active: boolean) {
  const session = await requireSession();
  requireSuperOffice(session.role);

  await db.rawType.update({ where: { id }, data: { active } });
  revalidatePath("/catalog/raw-types");
}
