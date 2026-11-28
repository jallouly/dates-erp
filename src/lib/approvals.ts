import type { ApprovalRequest } from "@prisma/client";
import { applyMovement, adjustReserved, type Tx, type ItemRef } from "./stock";

// Executes the effect of an approved request (spec 6: nothing changes until
// approved). Called inside the deciding transaction in /approvals actions.

function lineRef(l: {
  itemKind: string;
  rawTypeId: string | null;
  sortedTypeId: string | null;
  productModelId: string | null;
  materialId: string | null;
}): ItemRef {
  return {
    itemKind: l.itemKind as ItemRef["itemKind"],
    rawTypeId: l.rawTypeId,
    sortedTypeId: l.sortedTypeId,
    productModelId: l.productModelId,
    materialId: l.materialId,
  };
}

export async function executeApproval(tx: Tx, request: ApprovalRequest, superUserId: string) {
  switch (request.kind) {
    case "RETURN": {
      const ret = await tx.return.findUniqueOrThrow({
        where: { id: request.returnId ?? request.entityId },
        include: { lines: true },
      });
      for (const line of ret.lines) {
        // RETAIL behaves like CUSTOMER — a retailer branch is an external
        // party goods come back *into* our warehouse from, same as an
        // individual customer (unlike SUPPLIER, where goods leave our
        // warehouse going the other direction). v2 bug: this branch
        // originally only checked "CUSTOMER", so RETAIL fell through both
        // conditions and silently had no stock effect at all.
        if ((ret.party === "CUSTOMER" || ret.party === "RETAIL") && ret.action === "RESTOCK") {
          // Goods come back into stock at the chosen location.
          await applyMovement(tx, {
            ...lineRef(line),
            locationId: ret.restockLocationId!,
            batchId: line.batchId,
            qtyDelta: line.quantity,
            reason: "RETURN_RESTOCK",
            sourceDocType: "Return",
            sourceDocId: ret.id,
            userId: superUserId,
          });
        } else if (ret.party === "SUPPLIER") {
          // Goods leave stock, back to the supplier.
          await applyMovement(tx, {
            ...lineRef(line),
            locationId: ret.restockLocationId!,
            batchId: line.batchId,
            qtyDelta: -line.quantity,
            reason: "RETURN_WRITEOFF",
            sourceDocType: "Return",
            sourceDocId: ret.id,
            userId: superUserId,
          });
        }
        // CUSTOMER/RETAIL + WRITE_OFF: returned goods are discarded without
        // ever re-entering stock — the record itself is the trace.
      }
      break;
    }

    case "STOCK_ADJUSTMENT":
    case "WASTE_WRITE_OFF": {
      const adj = await tx.adjustment.findUniqueOrThrow({
        where: { id: request.adjustmentId ?? request.entityId },
      });
      await applyMovement(tx, {
        ...lineRef(adj),
        locationId: adj.locationId,
        batchId: adj.batchId,
        qtyDelta: adj.qtyDelta,
        reason: "ADJUSTMENT",
        sourceDocType: "Adjustment",
        sourceDocId: adj.id,
        userId: superUserId,
        note: adj.reason,
      });
      break;
    }

    case "TRANSFER_SHORTFALL":
      // The ledger already shows the loss (full out, partial in) — approval
      // acknowledges it; no further stock change.
      break;

    case "CANCEL_SALE": {
      const sale = await tx.sale.findUniqueOrThrow({
        where: { id: request.entityId },
        include: { lines: true },
      });
      if (sale.status !== "RESERVED") throw new Error("Sale is no longer reserved.");
      for (const line of sale.lines) {
        const ref: ItemRef =
          line.kind === "FINISHED"
            ? { itemKind: "FINISHED", productModelId: line.productModelId }
            : { itemKind: "SORTED", sortedTypeId: line.sortedTypeId };
        await adjustReserved(tx, ref, sale.locationId, -line.quantity, {
          reason: "SALE_RELEASE",
          sourceDocType: "Sale",
          sourceDocId: sale.id,
          userId: superUserId,
        });
      }
      await tx.sale.update({
        where: { id: sale.id },
        data: { status: "CANCELLED", cancelledAt: new Date() },
      });
      break;
    }

    case "WORKER_ADD":
      await tx.worker.update({ where: { id: request.entityId }, data: { active: true } });
      break;
    case "WORKER_DEACTIVATE":
      await tx.worker.update({ where: { id: request.entityId }, data: { active: false } });
      break;
    case "WORKER_EDIT": {
      const after = JSON.parse(request.afterJson ?? "{}");
      const allowed = [
        "name",
        "departmentId",
        "positionId",
        "employmentType",
        "agentId",
        "salaryType",
        "monthlySalary",
        "dailyRate",
        "commissionPct",
        "phone",
        "joinDate",
        "shift",
      ] as const;
      const data: Record<string, unknown> = {};
      for (const key of allowed) if (key in after) data[key] = after[key];
      await tx.worker.update({ where: { id: request.entityId }, data });
      break;
    }

    case "AGENT_ADD":
      await tx.agent.update({ where: { id: request.entityId }, data: { active: true } });
      break;
    case "AGENT_DEACTIVATE":
      await tx.agent.update({ where: { id: request.entityId }, data: { active: false } });
      break;

    case "CUSTOMER_EDIT": {
      const after = JSON.parse(request.afterJson ?? "{}");
      const data: Record<string, unknown> = {};
      for (const key of ["name", "phone", "notes", "salesmanWorkerId"]) if (key in after) data[key] = after[key];
      await tx.customer.update({ where: { id: request.entityId }, data });
      break;
    }
    case "CUSTOMER_DEACTIVATE":
      await tx.customer.update({ where: { id: request.entityId }, data: { active: false } });
      break;

    // Same shape either way — only WHO may decide differs (Super for
    // ATTENDANCE_EDIT, Office for ATTENDANCE_DAILY_ENTRY), enforced at
    // decide-time via canDecideApproval(), not here.
    case "ATTENDANCE_EDIT":
    case "ATTENDANCE_DAILY_ENTRY": {
      const after = JSON.parse(request.afterJson ?? "{}");
      if (request.entityId.startsWith("NEW:")) {
        // Marking a previously unmarked day: the record is only created on
        // approval (nothing changes until approved). entityId is
        // "NEW:<workerId>:<date>" — see markAttendance() in hr/actions.ts.
        await tx.attendance.create({
          data: {
            workerId: String(after.workerId),
            date: new Date(String(after.date)),
            status: String(after.status),
            overtimeHours: Number(after.overtimeHours ?? 0),
            remarks: after.remarks ? String(after.remarks) : null,
            markedByUserId: superUserId,
          },
        });
      } else {
        await tx.attendance.update({
          where: { id: request.entityId },
          data: {
            status: String(after.status),
            overtimeHours: Number(after.overtimeHours ?? 0),
            remarks: after.remarks ? String(after.remarks) : null,
          },
        });
      }
      break;
    }

    case "RESERVED_QTY_CHANGE": {
      const after = JSON.parse(request.afterJson ?? "{}");
      const ref: ItemRef = {
        itemKind: after.itemKind,
        productModelId: after.productModelId ?? null,
        sortedTypeId: after.sortedTypeId ?? null,
      };
      const line = await tx.saleLine.findUniqueOrThrow({ where: { id: after.saleLineId } });
      const delta = after.quantity - line.quantity;
      await adjustReserved(tx, ref, after.locationId, delta, {
        reason: delta > 0 ? "SALE_RESERVE" : "SALE_RELEASE",
        sourceDocType: "ApprovalRequest",
        sourceDocId: request.id,
        userId: superUserId,
      });
      await tx.saleLine.update({ where: { id: after.saleLineId }, data: { quantity: after.quantity } });
      break;
    }

    default:
      throw new Error(`Unsupported approval kind: ${request.kind}`);
  }
}

/** Human summary of what a request will do, for the inbox. */
export function approvalSummary(request: ApprovalRequest): string {
  const KIND_LABELS: Record<string, string> = {
    RETURN: "Return",
    STOCK_ADJUSTMENT: "Stock adjustment",
    WASTE_WRITE_OFF: "Waste write-off",
    TRANSFER_SHORTFALL: "Transfer shortfall",
    CANCEL_SALE: "Cancel sale",
    WORKER_ADD: "Add worker",
    WORKER_EDIT: "Edit worker",
    WORKER_DEACTIVATE: "Deactivate worker",
    AGENT_ADD: "Add agent",
    AGENT_DEACTIVATE: "Deactivate agent",
    CUSTOMER_EDIT: "Edit customer",
    CUSTOMER_DEACTIVATE: "Deactivate customer",
    ATTENDANCE_EDIT: "Edit past attendance",
    ATTENDANCE_DAILY_ENTRY: "Daily attendance entry",
    RESERVED_QTY_CHANGE: "Change reserved quantity",
    EDIT: "Edit record",
  };
  return KIND_LABELS[request.kind] ?? request.kind;
}
