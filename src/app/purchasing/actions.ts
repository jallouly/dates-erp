"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/lib/db";
import { requireSession } from "@/lib/auth";
import { requireAccess, canActDirectly } from "@/lib/permissions";
import { applyMovement } from "@/lib/stock";
import { nextBatchCode } from "@/lib/batch";
import { logAudit } from "@/lib/audit";
import { withError } from "@/lib/forms";
import { SUPPLIER_ID_PREFIX } from "@/lib/enums";
import { nextSequentialId } from "@/lib/sequentialId";

const purchaseSchema = z.object({
  supplierId: z.string().min(1),
  rawTypeId: z.string().min(1),
  cartons: z.coerce.number().positive(),
  receiveDate: z.coerce.date(),
  locationId: z.string().min(1),
  notes: z.string().trim().optional(),
});

export async function createRawPurchase(formData: FormData) {
  const session = await requireSession();
  if (!canActDirectly(requireAccess(session.role, "rawPurchases"))) {
    throw new Error("No permission to create purchases.");
  }

  let errMsg: string | null = null;
  try {
    const p = purchaseSchema.parse({
      supplierId: formData.get("supplierId"),
      rawTypeId: formData.get("rawTypeId"),
      cartons: formData.get("cartons"),
      receiveDate: formData.get("receiveDate"),
      locationId: formData.get("locationId"),
      notes: formData.get("notes") ?? undefined,
    });

    await db.$transaction(async (tx) => {
      const code = await nextBatchCode(tx, "RAW", p.receiveDate);
      const batch = await tx.batch.create({
        data: {
          code,
          kind: "RAW",
          rawTypeId: p.rawTypeId,
          locationId: p.locationId,
          supplierId: p.supplierId,
          receiveDate: p.receiveDate,
        },
      });
      const purchase = await tx.purchase.create({
        data: {
          supplierId: p.supplierId,
          rawTypeId: p.rawTypeId,
          cartons: p.cartons,
          receiveDate: p.receiveDate,
          locationId: p.locationId,
          notes: p.notes || null,
          batchId: batch.id,
          createdByUserId: session.userId,
        },
      });
      await applyMovement(tx, {
        itemKind: "RAW",
        rawTypeId: p.rawTypeId,
        locationId: p.locationId,
        batchId: batch.id,
        qtyDelta: p.cartons,
        reason: "PURCHASE",
        sourceDocType: "Purchase",
        sourceDocId: purchase.id,
        userId: session.userId,
      });
      await logAudit(tx, {
        userId: session.userId,
        action: "CREATE",
        entityType: "Purchase",
        entityId: purchase.id,
        after: { ...p, batchCode: code },
      });
    });
  } catch (err) {
    errMsg = err instanceof Error ? err.message : "Failed to create purchase.";
  }

  if (errMsg) redirect(withError("/purchasing/new-purchase", errMsg));
  revalidatePath("/purchasing");
  redirect("/purchasing");
}

const receiptSchema = z.object({
  materialId: z.string().optional(),
  // v2: Purchasing/Office can add a new Consumable on the fly here, no
  // Super gate (unlike Packing Materials, which stay Catalog/Super-only —
  // see requireSuperOffice in catalog/materials/actions.ts).
  newConsumableName: z.string().trim().optional(),
  quantity: z.coerce.number().positive(),
  supplierId: z.string().optional(),
  locationId: z.string().min(1),
  date: z.coerce.date(),
});

export async function createMaterialReceipt(formData: FormData) {
  const session = await requireSession();
  if (!canActDirectly(requireAccess(session.role, "rawPurchases"))) {
    throw new Error("No permission to create material receipts.");
  }

  let errMsg: string | null = null;
  try {
    const p = receiptSchema.parse({
      materialId: formData.get("materialId") || undefined,
      newConsumableName: formData.get("newConsumableName") || undefined,
      quantity: formData.get("quantity"),
      supplierId: formData.get("supplierId") || undefined,
      locationId: formData.get("locationId"),
      date: formData.get("date"),
    });
    if (p.materialId && p.newConsumableName) {
      throw new Error("Pick an existing material OR name a new consumable, not both.");
    }
    if (!p.materialId && !p.newConsumableName) {
      throw new Error("Pick a material or name a new consumable.");
    }

    await db.$transaction(async (tx) => {
      let material;
      if (p.newConsumableName) {
        // Material.name has no DB-level unique constraint, so a duplicate
        // wouldn't error on its own — re-typing an existing consumable's
        // name instead of picking it from the dropdown almost certainly
        // means the same consumable, so reuse it rather than creating a
        // second "Cleaning Spray" (case-sensitive match).
        material =
          (await tx.material.findFirst({ where: { name: p.newConsumableName } })) ??
          (await tx.material.create({
            data: { name: p.newConsumableName, kind: "CONSUMABLE", unit: "piece" },
          }));
      } else {
        material = await tx.material.findUniqueOrThrow({ where: { id: p.materialId! } });
      }
      const receipt = await tx.materialReceipt.create({
        data: {
          materialId: material.id,
          quantity: p.quantity,
          supplierId: p.supplierId || null,
          locationId: p.locationId,
          date: p.date,
          createdByUserId: session.userId,
        },
      });
      await applyMovement(tx, {
        // PACKING_MATERIAL or CONSUMABLE — see Material.kind (v2 split).
        itemKind: material.kind as "PACKING_MATERIAL" | "CONSUMABLE",
        materialId: material.id,
        locationId: p.locationId,
        qtyDelta: p.quantity,
        reason: "MATERIAL_RECEIPT",
        sourceDocType: "MaterialReceipt",
        sourceDocId: receipt.id,
        userId: session.userId,
      });
      await logAudit(tx, {
        userId: session.userId,
        action: "CREATE",
        entityType: "MaterialReceipt",
        entityId: receipt.id,
        after: p,
      });
    });
  } catch (err) {
    errMsg = err instanceof Error ? err.message : "Failed to create receipt.";
  }

  if (errMsg) redirect(withError("/purchasing/new-receipt", errMsg));
  revalidatePath("/purchasing");
  redirect("/purchasing");
}

const supplierSchema = z.object({
  name: z.string().trim().min(1),
  phone: z.string().trim().optional(),
  category: z.string().trim().optional(),
});

export async function createSupplier(formData: FormData) {
  const session = await requireSession();
  // Chosen default 2 (spec section 14): Purchasing can create suppliers.
  if (!canActDirectly(requireAccess(session.role, "rawPurchases"))) {
    throw new Error("No permission to create suppliers.");
  }
  let errMsg: string | null = null;
  try {
    const p = supplierSchema.parse({
      name: formData.get("name"),
      phone: formData.get("phone") ?? undefined,
      category: formData.get("category") ?? undefined,
    });
    await db.$transaction(async (tx) => {
      const supplierId = await nextSequentialId(tx, "supplierSeq", SUPPLIER_ID_PREFIX);
      const supplier = await tx.supplier.create({
        data: { supplierId, name: p.name, phone: p.phone || null, category: p.category || null },
      });
      await logAudit(tx, {
        userId: session.userId,
        action: "CREATE",
        entityType: "Supplier",
        entityId: supplier.id,
        after: { ...p, supplierId },
      });
    });
  } catch (err) {
    errMsg = err instanceof Error ? err.message : "Failed to create supplier.";
  }

  if (errMsg) redirect(withError("/purchasing/suppliers", errMsg));
  revalidatePath("/purchasing/suppliers");
}

export async function editSupplier(id: string, formData: FormData) {
  const session = await requireSession();
  if (!canActDirectly(requireAccess(session.role, "rawPurchases"))) {
    throw new Error("No permission to edit suppliers.");
  }
  let errMsg: string | null = null;
  try {
    const p = supplierSchema.parse({
      name: formData.get("name"),
      phone: formData.get("phone") ?? undefined,
      category: formData.get("category") ?? undefined,
    });
    await db.supplier.update({
      where: { id },
      data: { name: p.name, phone: p.phone || null, category: p.category || null },
    });
  } catch (err) {
    errMsg = err instanceof Error ? err.message : "Failed to save changes.";
  }

  if (errMsg) redirect(withError("/purchasing/suppliers", errMsg));
  revalidatePath("/purchasing/suppliers");
}

export async function setSupplierActive(id: string, active: boolean) {
  const session = await requireSession();
  if (!canActDirectly(requireAccess(session.role, "rawPurchases"))) {
    throw new Error("No permission.");
  }
  await db.supplier.update({ where: { id }, data: { active } });
  revalidatePath("/purchasing/suppliers");
}
