import type { ApprovalKind, Role } from "./enums";
import { OFFICE_DECIDABLE_APPROVAL_KINDS } from "./enums";

// Mirrors the permission matrix in docs/date-company-system-spec.md section 1,
// as amended by the v2 customer change request (see
// docs/v2-implementation-plan.md). Cell values are free-form (not just
// booleans) because several cells carry scoped meaning ("View own sales",
// "Own module", ...) that individual modules interpret themselves. A
// missing entry means no access.

export const MODULES = [
  "catalog",
  "rawPurchases",
  "sortingEntries",
  "packingEntries",
  "sales",
  "deliveriesTransfers",
  "returns",
  "stock",
  "stockCounts",
  "workersAgents",
  // v2: attendancePayroll split in two — Office gets attendance
  // (approve-scoped) but explicitly NOT payroll, which stays Super-only.
  "attendance",
  "payroll",
  "reports",
  "approvalsInbox",
  "auditLog",
  "userAccounts",
] as const;
export type Module = (typeof MODULES)[number];

type Matrix = Record<Role, Partial<Record<Module, string>>>;

export const PERMISSIONS: Matrix = {
  SUPER: {
    catalog: "full",
    rawPurchases: "full",
    sortingEntries: "full",
    packingEntries: "full",
    sales: "full",
    deliveriesTransfers: "full",
    returns: "approve",
    stock: "full",
    stockCounts: "approve",
    workersAgents: "approve",
    attendance: "full",
    payroll: "full",
    reports: "full",
    approvalsInbox: "full",
    auditLog: "full",
    userAccounts: "full",
  },
  OFFICE: {
    catalog: "view",
    // v2: was "view" — Office now has full purchasing access too (they
    // print/file purchase records), Purchasing stays its own role too.
    rawPurchases: "full",
    sortingEntries: "view",
    packingEntries: "view",
    sales: "view",
    deliveriesTransfers: "view",
    returns: "create",
    stock: "view",
    stockCounts: "view",
    workersAgents: "view",
    // v2: confirms dept-submitted daily attendance entries (Sorting/Packing/
    // Logistics) and directly marks attendance for Sales/Purchasing workers
    // (who have no dedicated marking screen of their own). See
    // OFFICE_DECIDABLE_APPROVAL_KINDS / canDecideApproval() below — Office's
    // decide-rights are scoped to attendance only, nothing else.
    attendance: "approve",
    // Deliberately no `payroll` key — confirmed explicitly: only Super can
    // see or control payroll, Office included.
    // customers/retailers modules land in Phase 2 alongside their actual
    // catalog pages (Office gets full access there too, per confirmed Q6/26).
    // Scoped to attendance-confirmation requests only — see approvals/page.tsx.
    approvalsInbox: "view",
    reports: "full",
  },
  HR: {
    workersAgents: "create",
    attendance: "full",
    // No `payroll` key — per the same "only Super" confirmation as Office.
    // This is a real capability change from v1 (HR used to run payroll);
    // flagged in the v2 plan as worth double-checking if HR losing payroll
    // access specifically wasn't intended.
    reports: "own-module",
  },
  SALES: {
    sales: "create",
    // v2: scoping fixed to use the logged-in user's linked salesman Worker
    // instead of createdByUserId — see Phase 2 in the plan. No `stock` key
    // (removed per v2 — Sales no longer sees stock at all).
    deliveriesTransfers: "view-own-sales",
    reports: "own-sales",
  },
  PURCHASING: {
    catalog: "view",
    rawPurchases: "create",
    sortingEntries: "view",
    packingEntries: "view",
    stock: "view",
    reports: "own-module",
  },
  SORTING: {
    sortingEntries: "create",
    // v2: packingEntries removed entirely (was "view") — drops the Packing
    // icon from Sorting's dashboard, since the nav is derived from access.
    // v2: stock view scoped to Raw + Sorted + Consumables only.
    stock: "view-raw-sorted-consumables",
    // v2 8C: each section counts its own stock now, not Logistics/Super only.
    stockCounts: "create",
    attendance: "create",
    reports: "own-module",
  },
  PACKING: {
    packingEntries: "create",
    // v2: stock view scoped to Sorted + Packing Materials + Consumables
    // (no Finished Goods, no Raw) — see the flagged assumption in the plan.
    stock: "view-sorted-materials-consumables",
    stockCounts: "create",
    attendance: "create",
    reports: "own-module",
  },
  LOGISTICS: {
    rawPurchases: "view",
    sortingEntries: "view",
    packingEntries: "view",
    sales: "view",
    deliveriesTransfers: "create",
    // v2: was "view" — Logistics can now create returns too.
    returns: "create",
    // v2: scoped to Raw + Sorted + Finished + Consumables (drops Packing
    // Materials — was unscoped "full-view" over all four kinds before).
    stock: "view-raw-sorted-finished-consumables",
    stockCounts: "create",
    attendance: "create",
    reports: "own-module",
  },
};

export function hasAccess(role: Role, mod: Module): string | undefined {
  return PERMISSIONS[role][mod];
}

export function requireAccess(role: Role, mod: Module): string {
  const level = hasAccess(role, mod);
  if (!level) {
    throw new Error(`Role ${role} has no access to ${mod}`);
  }
  return level;
}

// Rule 2 in section 1: editing/cancelling/adjusting any posted record requires
// Super approval, regardless of the module-level access level above.
export function canActDirectly(level: string | undefined): boolean {
  return level === "full" || level === "create" || level === "approve";
}

// Section 2: "Only Super office creates catalog items." Catalog writes are
// not part of the approval workflow (section 6 doesn't list them) — Super is
// both the sole writer and the sole approver, so this is a direct check
// rather than routing through the approval matrix.
export function requireSuperOffice(role: Role): void {
  if (role !== "SUPER") {
    throw new Error("Only Super office can perform this action.");
  }
}

// v2: customers/retailers, and the "add a Consumable on the fly" exception
// to the catalog gate — both Office and Super, unlike requireSuperOffice.
export function requireOfficeOrSuper(role: Role): void {
  if (role !== "SUPER" && role !== "OFFICE") {
    throw new Error("Only Super office or Office can perform this action.");
  }
}

// v2: approvals used to be a single Super-only inbox. Office now decides
// attendance-confirmation requests specifically — everything else (returns,
// stock adjustments, worker/customer edits, ...) stays Super-only.
export function canDecideApproval(role: Role, kind: ApprovalKind): boolean {
  if (role === "SUPER") return true;
  if (role === "OFFICE") return OFFICE_DECIDABLE_APPROVAL_KINDS.includes(kind);
  return false;
}
