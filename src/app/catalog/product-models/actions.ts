"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/lib/db";
import { requireSession } from "@/lib/auth";
import { requireSuperOffice } from "@/lib/permissions";
import { withError, friendlyError } from "@/lib/forms";
import { bomBasisSchema } from "@/lib/enums";

const boxSizeSchema = z.object({
  name: z.string().trim().min(1),
  netWeightPerBoxKg: z.coerce.number().positive(),
  boxesPerMasterCarton: z.coerce.number().int().positive(),
  shelfLifeMonths: z.coerce.number().int().positive(),
});

export async function createBoxSize(formData: FormData) {
  const session = await requireSession();
  requireSuperOffice(session.role);

  let errMsg: string | null = null;
  try {
    const parsed = boxSizeSchema.parse({
      name: formData.get("name"),
      netWeightPerBoxKg: formData.get("netWeightPerBoxKg"),
      boxesPerMasterCarton: formData.get("boxesPerMasterCarton"),
      shelfLifeMonths: formData.get("shelfLifeMonths"),
    });
    await db.boxSize.create({ data: parsed });
  } catch (err) {
    errMsg = friendlyError(err, "That box size name is already used — pick a different one.");
  }

  if (errMsg) redirect(withError("/catalog/product-models", errMsg));
  revalidatePath("/catalog/product-models");
}

export async function editBoxSize(id: string, formData: FormData) {
  const session = await requireSession();
  requireSuperOffice(session.role);

  let errMsg: string | null = null;
  try {
    const parsed = boxSizeSchema.parse({
      name: formData.get("name"),
      netWeightPerBoxKg: formData.get("netWeightPerBoxKg"),
      boxesPerMasterCarton: formData.get("boxesPerMasterCarton"),
      shelfLifeMonths: formData.get("shelfLifeMonths"),
    });
    await db.boxSize.update({ where: { id }, data: parsed });
  } catch (err) {
    errMsg = friendlyError(err, "That box size name is already used — pick a different one.");
  }

  if (errMsg) redirect(withError("/catalog/product-models", errMsg));
  revalidatePath("/catalog/product-models");
}

export async function setBoxSizeActive(id: string, active: boolean) {
  const session = await requireSession();
  requireSuperOffice(session.role);

  await db.boxSize.update({ where: { id }, data: { active } });
  revalidatePath("/catalog/product-models");
}

const productModelSchema = z.object({
  name: z.string().trim().min(1),
  sku: z.string().trim().min(1),
  minStockMasterCartons: z.coerce.number().min(0),
});

export async function createProductModel(boxSizeId: string, formData: FormData) {
  const session = await requireSession();
  requireSuperOffice(session.role);

  let errMsg: string | null = null;
  try {
    const parsed = productModelSchema.parse({
      name: formData.get("name"),
      sku: formData.get("sku"),
      minStockMasterCartons: formData.get("minStockMasterCartons"),
    });
    await db.productModel.create({ data: { ...parsed, boxSizeId } });
  } catch (err) {
    errMsg = friendlyError(
      err,
      "That SKU is already used — pick a different one."
    );
  }

  if (errMsg) redirect(withError(`/catalog/product-models/${boxSizeId}`, errMsg));
  revalidatePath(`/catalog/product-models/${boxSizeId}`);
}

export async function editProductModel(boxSizeId: string, id: string, formData: FormData) {
  const session = await requireSession();
  requireSuperOffice(session.role);

  let errMsg: string | null = null;
  try {
    const parsed = productModelSchema.parse({
      name: formData.get("name"),
      sku: formData.get("sku"),
      minStockMasterCartons: formData.get("minStockMasterCartons"),
    });
    await db.productModel.update({ where: { id }, data: parsed });
  } catch (err) {
    errMsg = friendlyError(
      err,
      "That SKU is already used — pick a different one."
    );
  }

  if (errMsg) redirect(withError(`/catalog/product-models/${boxSizeId}`, errMsg));
  revalidatePath(`/catalog/product-models/${boxSizeId}`);
}

export async function setProductModelActive(boxSizeId: string, id: string, active: boolean) {
  const session = await requireSession();
  requireSuperOffice(session.role);

  await db.productModel.update({ where: { id }, data: { active } });
  revalidatePath(`/catalog/product-models/${boxSizeId}`);
  revalidatePath(`/catalog/product-models/${boxSizeId}/${id}`);
}

const bomLineSchema = z.object({
  productModelId: z.string().trim().min(1),
  materialId: z.string().trim().min(1),
  quantity: z.coerce.number().positive(),
  basis: bomBasisSchema,
});

export async function addBomLine(boxSizeId: string, formData: FormData) {
  const session = await requireSession();
  requireSuperOffice(session.role);

  let errMsg: string | null = null;
  try {
    const parsed = bomLineSchema.parse({
      productModelId: formData.get("productModelId"),
      materialId: formData.get("materialId"),
      quantity: formData.get("quantity"),
      basis: formData.get("basis"),
    });
    await db.bomLine.create({ data: parsed });
  } catch (err) {
    errMsg = friendlyError(err, "That material is already in this BOM — remove it first if you need to change it.");
  }

  if (errMsg) redirect(withError(`/catalog/product-models/${boxSizeId}/${formData.get("productModelId")}`, errMsg));
  revalidatePath(`/catalog/product-models/${boxSizeId}/${formData.get("productModelId")}`);
}

export async function removeBomLine(boxSizeId: string, productModelId: string, bomLineId: string) {
  const session = await requireSession();
  requireSuperOffice(session.role);

  await db.bomLine.delete({ where: { id: bomLineId } });
  revalidatePath(`/catalog/product-models/${boxSizeId}/${productModelId}`);
}
