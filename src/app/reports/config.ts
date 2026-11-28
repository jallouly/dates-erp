import type { Role } from "@/lib/enums";

// Spec section 10: Office + Super see all reports; each department sees the
// reports of its own module.
export const REPORTS: { slug: string; title: string; desc: string; roles: Role[] }[] = [
  { slug: "stock", title: "Stock", desc: "By location / item / batch", roles: ["SUPER", "OFFICE", "PURCHASING", "SORTING", "PACKING", "LOGISTICS"] },
  { slug: "sorting-yield", title: "Sorting yield", desc: "Per batch and per raw type", roles: ["SUPER", "OFFICE", "SORTING"] },
  { slug: "packing-waste", title: "Packing waste", desc: "Waste and damaged materials", roles: ["SUPER", "OFFICE", "PACKING"] },
  { slug: "sales", title: "Sales", desc: "By customer / salesman / product", roles: ["SUPER", "OFFICE", "SALES"] },
  { slug: "commissions", title: "Commissions", desc: "Per salesman, delivered sales only", roles: ["SUPER", "OFFICE", "SALES"] },
  { slug: "attendance", title: "Attendance summary", desc: "Per worker per month", roles: ["SUPER", "OFFICE", "HR"] },
  { slug: "payroll", title: "Payroll & agent statements", desc: "Monthly runs", roles: ["SUPER", "OFFICE", "HR"] },
  { slug: "losses", title: "Losses overview", desc: "Sorting loss + packing waste + write-offs", roles: ["SUPER", "OFFICE"] },
  { slug: "expiry", title: "Expiry report", desc: "Finished batches by expiry date", roles: ["SUPER", "OFFICE", "LOGISTICS"] },
  { slug: "traceability", title: "Traceability lookup", desc: "FIN → SRT → RAW → supplier by batch code", roles: ["SUPER", "OFFICE", "LOGISTICS"] },
];

export function reportsFor(role: Role) {
  return REPORTS.filter((r) => r.roles.includes(role));
}
