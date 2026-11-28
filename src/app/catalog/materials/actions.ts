"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/lib/db";
import { requireSession } from "@/lib/auth";
import { requireSuperOffice } from "@/lib/permissions";
import { withError, friendlyError } from "@/lib/forms";

// --- simple/flat materials (no item hierarchy — unchanged since before v2) --

const createSchema = z.object({
  name: z.string().trim().min(1),
  unit: z.string().trim().min(1),
  minStock: z.coerce.number().min(0),
});

export async function createMaterial(formData: FormData) {
  const session = await requireSession();
  requireSuperOffice(session.role);

  let errMsg: string | null = null;
  try {
    const parsed = createSchema.parse({
      name: formData.get("name"),
      unit: formData.get("unit"),
      minStock: formData.get("minStock"),
    });
    await db.material.create({ data: parsed });
  } catch (err) {
    errMsg = friendlyError(err, "Failed to create material.");
  }

  if (errMsg) redirect(withError("/catalog/materials", errMsg));
  revalidatePath("/catalog/materials");
}

export async function editMaterialSimple(id: string, formData: FormData) {
  const session = await requireSession();
  requireSuperOffice(session.role);

  let errMsg: string | null = null;
  try {
    const parsed = createSchema.parse({
      name: formData.get("name"),
      unit: formData.get("unit"),
      minStock: formData.get("minStock"),
    });
    await db.material.update({ where: { id }, data: parsed });
  } catch (err) {
    errMsg = friendlyError(err, "Failed to save changes.");
  }

  if (errMsg) redirect(withError("/catalog/materials", errMsg));
  revalidatePath("/catalog/materials");
}

export async function setMaterialActive(id: string, active: boolean) {
  const session = await requireSession();
  requireSuperOffice(session.role);

  await db.material.update({ where: { id }, data: { active } });
  revalidatePath("/catalog/materials");
}

// --- material items (e.g. "Master Carton") + their size/variety variants ---

const itemSchema = z.object({
  name: z.string().trim().min(1),
});

export async function createMaterialItem(formData: FormData) {
  const session = await requireSession();
  requireSuperOffice(session.role);

  let errMsg: string | null = null;
  try {
    const parsed = itemSchema.parse({ name: formData.get("name") });
    await db.materialItem.create({ data: parsed });
  } catch (err) {
    errMsg = friendlyError(err, "That item name is already used — pick a different one.");
  }

  if (errMsg) redirect(withError("/catalog/materials", errMsg));
  revalidatePath("/catalog/materials");
}

export async function editMaterialItem(id: string, formData: FormData) {
  const session = await requireSession();
  requireSuperOffice(session.role);

  let errMsg: string | null = null;
  try {
    const parsed = itemSchema.parse({ name: formData.get("name") });
    await db.$transaction(async (tx) => {
      await tx.materialItem.update({ where: { id }, data: parsed });
      // Keep every variant's denormalized display name in sync with the
      // item's name (same reason SortedType.name/Material.name stay
      // denormalized — the ~20 existing display call sites read Material.name
      // directly and shouldn't all need to change).
      const variants = await tx.material.findMany({ where: { itemId: id } });
      for (const v of variants) {
        await tx.material.update({
          where: { id: v.id },
          data: { name: variantName(parsed.name, v.size, v.variety) },
        });
      }
    });
  } catch (err) {
    errMsg = friendlyError(err, "That item name is already used — pick a different one.");
  }

  if (errMsg) redirect(withError("/catalog/materials", errMsg));
  revalidatePath("/catalog/materials");
}

export async function setMaterialItemActive(id: string, active: boolean) {
  const session = await requireSession();
  requireSuperOffice(session.role);

  await db.materialItem.update({ where: { id }, data: { active } });
  revalidatePath("/catalog/materials");
}

function variantName(itemName: string, size: string | null, variety: string | null) {
  return [itemName, size, variety].filter(Boolean).join(" — ");
}

const variantSchema = z.object({
  size: z.string().trim().min(1),
  variety: z.string().trim().min(1),
  unit: z.string().trim().min(1),
  minStock: z.coerce.number().min(0),
});

export async function createMaterialVariant(itemId: string, formData: FormData) {
  const session = await requireSession();
  requireSuperOffice(session.role);

  let errMsg: string | null = null;
  try {
    const parsed = variantSchema.parse({
      size: formData.get("size"),
      variety: formData.get("variety"),
      unit: formData.get("unit"),
      minStock: formData.get("minStock"),
    });
    await db.$transaction(async (tx) => {
      const item = await tx.materialItem.findUniqueOrThrow({ where: { id: itemId } });
      await tx.material.create({
        data: {
          itemId,
          size: parsed.size,
          variety: parsed.variety,
          name: variantName(item.name, parsed.size, parsed.variety),
          unit: parsed.unit,
          minStock: parsed.minStock,
        },
      });
    });
  } catch (err) {
    errMsg = friendlyError(err, "That size/variety combination already exists under this item.");
  }

  if (errMsg) redirect(withError(`/catalog/materials/${itemId}`, errMsg));
  revalidatePath(`/catalog/materials/${itemId}`);
}

export async function setMaterialVariantActive(itemId: string, id: string, active: boolean) {
  const session = await requireSession();
  requireSuperOffice(session.role);

  await db.material.update({ where: { id }, data: { active } });
  revalidatePath(`/catalog/materials/${itemId}`);
}

export async function editMaterialVariant(itemId: string, id: string, formData: FormData) {
  const session = await requireSession();
  requireSuperOffice(session.role);

  let errMsg: string | null = null;
  try {
    const parsed = variantSchema.parse({
      size: formData.get("size"),
      variety: formData.get("variety"),
      unit: formData.get("unit"),
      minStock: formData.get("minStock"),
    });
    await db.$transaction(async (tx) => {
      const item = await tx.materialItem.findUniqueOrThrow({ where: { id: itemId } });
      await tx.material.update({
        where: { id },
        data: {
          size: parsed.size,
          variety: parsed.variety,
          name: variantName(item.name, parsed.size, parsed.variety),
          unit: parsed.unit,
          minStock: parsed.minStock,
        },
      });
    });
  } catch (err) {
    errMsg = friendlyError(err, "That size/variety combination already exists under this item.");
  }

  if (errMsg) redirect(withError(`/catalog/materials/${itemId}`, errMsg));
  revalidatePath(`/catalog/materials/${itemId}`);
}
