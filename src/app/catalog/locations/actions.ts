"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/lib/db";
import { requireSession } from "@/lib/auth";
import { requireSuperOffice } from "@/lib/permissions";
import { locationTypeSchema } from "@/lib/enums";
import { withError, friendlyError } from "@/lib/forms";

const locationSchema = z.object({
  name: z.string().trim().min(1),
  type: locationTypeSchema,
  address: z.string().trim().optional(),
});

export async function createLocation(formData: FormData) {
  const session = await requireSession();
  requireSuperOffice(session.role);

  let errMsg: string | null = null;
  try {
    const parsed = locationSchema.parse({
      name: formData.get("name"),
      type: formData.get("type"),
      address: formData.get("address") || undefined,
    });
    await db.location.create({ data: { ...parsed, address: parsed.address || null } });
  } catch (err) {
    errMsg = friendlyError(err, "That location name is already used — pick a different one.");
  }

  if (errMsg) redirect(withError("/catalog/locations", errMsg));
  revalidatePath("/catalog/locations");
}

export async function editLocation(id: string, formData: FormData) {
  const session = await requireSession();
  requireSuperOffice(session.role);

  let errMsg: string | null = null;
  try {
    const parsed = locationSchema.parse({
      name: formData.get("name"),
      type: formData.get("type"),
      address: formData.get("address") || undefined,
    });
    await db.location.update({ where: { id }, data: { ...parsed, address: parsed.address || null } });
  } catch (err) {
    errMsg = friendlyError(err, "That location name is already used — pick a different one.");
  }

  if (errMsg) redirect(withError("/catalog/locations", errMsg));
  revalidatePath("/catalog/locations");
}

export async function setLocationActive(id: string, active: boolean) {
  const session = await requireSession();
  requireSuperOffice(session.role);

  await db.location.update({ where: { id }, data: { active } });
  revalidatePath("/catalog/locations");
}
