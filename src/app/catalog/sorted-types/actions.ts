"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/lib/db";
import { requireSession } from "@/lib/auth";
import { requireSuperOffice } from "@/lib/permissions";
import { withError, friendlyError } from "@/lib/forms";

const createSchema = z.object({
  varietyId: z.string().trim().optional(),
  newVarietyName: z.string().trim().optional(),
  newVarietyCode: z.string().trim().optional(),
  grade: z.string().trim().min(1),
  cartonWeightKg: z.coerce.number().positive(),
  minStock: z.coerce.number().min(0),
  sellableBulk: z.boolean(),
});

export async function createSortedType(formData: FormData) {
  const session = await requireSession();
  requireSuperOffice(session.role);

  let errMsg: string | null = null;
  try {
    const parsed = createSchema.parse({
      varietyId: formData.get("varietyId") || undefined,
      newVarietyName: formData.get("newVarietyName") || undefined,
      newVarietyCode: formData.get("newVarietyCode") || undefined,
      grade: formData.get("grade"),
      cartonWeightKg: formData.get("cartonWeightKg"),
      minStock: formData.get("minStock"),
      sellableBulk: formData.get("sellableBulk") === "on",
    });
    if (parsed.varietyId && parsed.newVarietyName) {
      throw new Error("Pick an existing variety OR name a new one, not both.");
    }
    if (!parsed.varietyId && !parsed.newVarietyName) {
      throw new Error("Pick a variety or name a new one.");
    }
    if (parsed.newVarietyName && !parsed.newVarietyCode) {
      throw new Error("A new variety needs a code — every grade under it will share it.");
    }

    await db.$transaction(async (tx) => {
      // Re-typing an existing variety name instead of picking it from the
      // dropdown almost certainly means the same variety — reuse it (and
      // keep its existing code) rather than erroring.
      const variety = parsed.newVarietyName
        ? await tx.dateVariety.upsert({
            where: { name: parsed.newVarietyName },
            update: {},
            create: { name: parsed.newVarietyName, code: parsed.newVarietyCode },
          })
        : await tx.dateVariety.findUniqueOrThrow({ where: { id: parsed.varietyId } });

      await tx.sortedType.create({
        data: {
          varietyId: variety.id,
          grade: parsed.grade,
          name: `${variety.name} ${parsed.grade}`,
          cartonWeightKg: parsed.cartonWeightKg,
          minStock: parsed.minStock,
          sellableBulk: parsed.sellableBulk,
        },
      });
    });
  } catch (err) {
    errMsg = friendlyError(err, "That code is already used by another variety — pick a different one.");
  }

  if (errMsg) redirect(withError("/catalog/sorted-types", errMsg));
  revalidatePath("/catalog/sorted-types");
}

const editSchema = z.object({
  grade: z.string().trim().min(1),
  cartonWeightKg: z.coerce.number().positive(),
  minStock: z.coerce.number().min(0),
  sellableBulk: z.boolean(),
});

export async function editSortedType(id: string, formData: FormData) {
  const session = await requireSession();
  requireSuperOffice(session.role);

  let errMsg: string | null = null;
  try {
    const parsed = editSchema.parse({
      grade: formData.get("grade"),
      cartonWeightKg: formData.get("cartonWeightKg"),
      minStock: formData.get("minStock"),
      sellableBulk: formData.get("sellableBulk") === "on",
    });

    await db.$transaction(async (tx) => {
      const existing = await tx.sortedType.findUniqueOrThrow({
        where: { id },
        include: { variety: true },
      });
      await tx.sortedType.update({
        where: { id },
        data: {
          grade: parsed.grade,
          name: `${existing.variety.name} ${parsed.grade}`,
          cartonWeightKg: parsed.cartonWeightKg,
          minStock: parsed.minStock,
          sellableBulk: parsed.sellableBulk,
        },
      });
    });
  } catch (err) {
    errMsg = friendlyError(err, "That grade already exists under this variety — pick a different one.");
  }

  if (errMsg) redirect(withError("/catalog/sorted-types", errMsg));
  revalidatePath("/catalog/sorted-types");
}

export async function setSortedTypeActive(id: string, active: boolean) {
  const session = await requireSession();
  requireSuperOffice(session.role);

  await db.sortedType.update({ where: { id }, data: { active } });
  revalidatePath("/catalog/sorted-types");
}

const varietySchema = z.object({
  name: z.string().trim().min(1),
  code: z.string().trim().min(1),
});

export async function editVariety(id: string, formData: FormData) {
  const session = await requireSession();
  requireSuperOffice(session.role);

  let errMsg: string | null = null;
  try {
    const parsed = varietySchema.parse({
      name: formData.get("name"),
      code: formData.get("code"),
    });
    await db.$transaction(async (tx) => {
      await tx.dateVariety.update({ where: { id }, data: parsed });
      // Keep every grade's denormalized display name in sync with the
      // variety's name (same reason SortedType.name is denormalized at all).
      const grades = await tx.sortedType.findMany({ where: { varietyId: id } });
      for (const g of grades) {
        await tx.sortedType.update({ where: { id: g.id }, data: { name: `${parsed.name} ${g.grade}` } });
      }
    });
  } catch (err) {
    errMsg = friendlyError(err, "That name or code is already used by another variety — pick a different one.");
  }

  if (errMsg) redirect(withError("/catalog/sorted-types", errMsg));
  revalidatePath("/catalog/sorted-types");
}
