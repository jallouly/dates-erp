import { z } from "zod";

export const ROLES = [
  "SUPER",
  "OFFICE",
  "HR",
  "SALES",
  "PURCHASING",
  "SORTING",
  "PACKING",
  "LOGISTICS",
] as const;
export type Role = (typeof ROLES)[number];
export const roleSchema = z.enum(ROLES);

// UI label: "Source". PERMANENT = Company (fixed EMP prefix, no Agent
// record); AGENCY = sourced via a specific Agent record (Sham, or any other
// agency Super has added) — see Agent.codePrefix for the employee-id rule.
export const EMPLOYMENT_TYPES = ["PERMANENT", "AGENCY"] as const;
export type EmploymentType = (typeof EMPLOYMENT_TYPES)[number];
export const employmentTypeSchema = z.enum(EMPLOYMENT_TYPES);

// UI label: "Employment Type" (Monthly & Daily dropdown per the customer's
// v2 request — same field, just relabeled in the UI, not renamed here).
export const SALARY_TYPES = ["MONTHLY", "DAILY"] as const;
export type SalaryType = (typeof SALARY_TYPES)[number];
export const salaryTypeSchema = z.enum(SALARY_TYPES);

export const SHIFTS = ["DAY", "NIGHT", "MIDSHIFT"] as const;
export type Shift = (typeof SHIFTS)[number];
export const shiftSchema = z.enum(SHIFTS);

// Company's own fixed employee-id prefix (no Agent record needed for it —
// only agency sources have an Agent row with its own codePrefix).
export const COMPANY_EMPLOYEE_ID_PREFIX = "EMP";

// Auto-generated, unique, sequential IDs for customers/suppliers (v2 catalog
// overhaul) — see src/lib/sequentialId.ts.
export const CUSTOMER_ID_PREFIX = "CUS";
export const SUPPLIER_ID_PREFIX = "SUP";

// Replaces the old boolean present/absent (v2). Pay treatment is fixed by
// the customer's rules, not configurable per-worker — see PAID_ATTENDANCE_
// STATUSES / HALF_PAID_ATTENDANCE_STATUSES below, applied in payroll calc.
export const ATTENDANCE_STATUSES = [
  "PRESENT",
  "ABSENT",
  "HALF_DAY",
  "OFF_DAY",
  "ANNUAL_LEAVE",
  "SICK_LEAVE",
  "EMERGENCY_LEAVE",
  "PUBLIC_HOLIDAY",
  "MC",
] as const;
export type AttendanceStatus = (typeof ATTENDANCE_STATUSES)[number];
export const attendanceStatusSchema = z.enum(ATTENDANCE_STATUSES);

// Paid like a full Present day.
export const PAID_ATTENDANCE_STATUSES: readonly AttendanceStatus[] = [
  "PRESENT",
  "OFF_DAY",
  "ANNUAL_LEAVE",
  "PUBLIC_HOLIDAY",
  "MC",
];
// Half of the daily-rate-equivalent for that day.
export const HALF_PAID_ATTENDANCE_STATUSES: readonly AttendanceStatus[] = ["HALF_DAY"];
// Everything else (ABSENT, SICK_LEAVE, EMERGENCY_LEAVE) is unpaid, same
// treatment as today's "absent".

export const LOCATION_TYPES = ["HEADQUARTERS", "RENTED_COLD_ROOM", "OTHER"] as const;
export type LocationType = (typeof LOCATION_TYPES)[number];
export const locationTypeSchema = z.enum(LOCATION_TYPES);

export const BATCH_KINDS = ["RAW", "SORTED", "FINISHED"] as const;
export type BatchKind = (typeof BATCH_KINDS)[number];
export const batchKindSchema = z.enum(BATCH_KINDS);

// MATERIAL split in two (v2): PACKING_MATERIAL is the original concept
// (Super-controlled, tied to a ProductModel's BOM, drives costing).
// CONSUMABLE is new — general operational supplies, addable on the fly by
// Purchasing/Office without a Super gate.
export const STOCK_ITEM_KINDS = ["RAW", "SORTED", "FINISHED", "PACKING_MATERIAL", "CONSUMABLE"] as const;
export type StockItemKind = (typeof STOCK_ITEM_KINDS)[number];
export const stockItemKindSchema = z.enum(STOCK_ITEM_KINDS);

// FINISHED stock/sale/delivery/transfer quantities are in PACKETS (v2) —
// see ProductModel.boxesPerMasterCarton for the packets-per-carton ratio.
// RAW and SORTED stay in cartons/kg, unchanged.

export const BOM_BASES = ["PER_BOX", "PER_MASTER_CARTON"] as const;
export type BomBasis = (typeof BOM_BASES)[number];
export const bomBasisSchema = z.enum(BOM_BASES);

export const SALE_LINE_KINDS = ["FINISHED", "SORTED_BULK"] as const;
export type SaleLineKind = (typeof SALE_LINE_KINDS)[number];
export const saleLineKindSchema = z.enum(SALE_LINE_KINDS);

export const SALE_STATUSES = ["RESERVED", "DELIVERED", "CANCELLED"] as const;
export type SaleStatus = (typeof SALE_STATUSES)[number];
export const saleStatusSchema = z.enum(SALE_STATUSES);

export const TRANSFER_STATUSES = ["IN_TRANSIT", "RECEIVED"] as const;
export type TransferStatus = (typeof TRANSFER_STATUSES)[number];
export const transferStatusSchema = z.enum(TRANSFER_STATUSES);

// Internal requisitions (Sorting/Packing/Logistics -> Office or Super).
export const REQUISITION_STATUSES = ["REQUESTED", "PREPARING", "READY"] as const;
export type RequisitionStatus = (typeof REQUISITION_STATUSES)[number];
export const requisitionStatusSchema = z.enum(REQUISITION_STATUSES);

// Standalone loading-bay dispatch orders (Office/Super -> Logistics), not
// linked to any Sale. Only Logistics can advance the status.
export const DISPATCH_STATUSES = ["REQUESTED", "PREPARING", "READY", "OUT_FOR_DELIVERY"] as const;
export type DispatchStatus = (typeof DISPATCH_STATUSES)[number];
export const dispatchStatusSchema = z.enum(DISPATCH_STATUSES);

export const RETURN_PARTIES = ["CUSTOMER", "SUPPLIER", "RETAIL"] as const;
export type ReturnParty = (typeof RETURN_PARTIES)[number];
export const returnPartySchema = z.enum(RETURN_PARTIES);

export const RETURN_ACTIONS = ["RESTOCK", "WRITE_OFF"] as const;
export type ReturnAction = (typeof RETURN_ACTIONS)[number];
export const returnActionSchema = z.enum(RETURN_ACTIONS);

export const APPROVAL_KINDS = [
  "EDIT",
  "CANCEL_SALE",
  "STOCK_ADJUSTMENT",
  "TRANSFER_SHORTFALL",
  "RETURN",
  "WASTE_WRITE_OFF",
  "WORKER_ADD",
  "WORKER_EDIT",
  "WORKER_DEACTIVATE",
  "AGENT_ADD",
  "AGENT_DEACTIVATE",
  "CUSTOMER_EDIT",
  "CUSTOMER_DEACTIVATE",
  "ATTENDANCE_EDIT",
  // v2 additions:
  "ATTENDANCE_DAILY_ENTRY", // dept-submitted daily attendance -> Office decides (not Super)
  "RESERVED_QTY_CHANGE", // Logistics requesting a change to a Sale's reserved qty -> Super decides
] as const;
export type ApprovalKind = (typeof APPROVAL_KINDS)[number];
export const approvalKindSchema = z.enum(APPROVAL_KINDS);

export const APPROVAL_STATUSES = ["PENDING", "APPROVED", "REJECTED"] as const;
export type ApprovalStatus = (typeof APPROVAL_STATUSES)[number];
export const approvalStatusSchema = z.enum(APPROVAL_STATUSES);

// Kinds Office can decide (attendance confirmations only) vs everything
// else, which stays Super-only. See requireApprover() in permissions.ts.
export const OFFICE_DECIDABLE_APPROVAL_KINDS: readonly ApprovalKind[] = ["ATTENDANCE_DAILY_ENTRY"];

export const ALERT_KINDS = [
  "LOW_STOCK",
  "EXPIRY",
  "PENDING_APPROVAL",
  "RESERVED_AWAITING_DELIVERY",
] as const;
export type AlertKind = (typeof ALERT_KINDS)[number];
export const alertKindSchema = z.enum(ALERT_KINDS);

export const STOCK_MOVEMENT_REASONS = [
  "PURCHASE",
  "MATERIAL_RECEIPT",
  "SORTING_IN",
  "SORTING_OUT",
  "PACKING_IN",
  "PACKING_OUT",
  "PACKING_MATERIAL_DEDUCT",
  "PACKING_DAMAGED",
  "SALE_RESERVE",
  "SALE_RELEASE",
  "DELIVERY_DEDUCT",
  "TRANSFER_OUT",
  "TRANSFER_IN_TRANSIT",
  "TRANSFER_IN",
  "RETURN_RESTOCK",
  "RETURN_WRITEOFF",
  "ADJUSTMENT",
] as const;
export type StockMovementReason = (typeof STOCK_MOVEMENT_REASONS)[number];
export const stockMovementReasonSchema = z.enum(STOCK_MOVEMENT_REASONS);
