# Date Company Management System — Specification v1.0

Status: agreed and locked. Web application hosted on the company's main server, reachable over the internet. English UI only. Login accounts exist only for workers — there is no self-registration.

---

## 1. Roles and permissions

Nine roles total: Super office, Office, HR, Sales, Purchasing, Sorting, Packing, Logistics (the "10 departments" figure was a miscount and is dropped).

| Module | Super | Office | HR | Sales | Purchasing | Sorting | Packing | Logistics |
|---|---|---|---|---|---|---|---|---|
| Catalog and settings | Full | View | — | — | View | — | — | — |
| Raw purchases and material receipts | Full | View | — | — | Create | — | — | View |
| Sorting entries | Full | View | — | — | View | Create | View | View |
| Packing entries | Full | View | — | — | View | — | Create | View |
| Sales | Full | View | — | Create | — | — | — | View |
| Deliveries and transfers | Full | View | — | View own sales | — | — | — | Create |
| Returns | Approve | Create | — | — | — | — | — | View |
| Stock (all locations) | Full | View | — | View available | View | View raw + sorted | View sorted + materials + finished | Full view |
| Stock counts | Approve | View | — | — | — | — | — | Create |
| Workers and agents | Approve | View | Create | — | — | — | — | — |
| Attendance and payroll | Full | View | Full | — | — | — | — | — |
| Reports | Full | Full | Own module | Own sales | Own module | Own module | Own module | Own module |
| Approvals inbox | Full | — | — | — | — | — | — | — |
| Audit log | Full | — | — | — | — | — | — | — |
| User accounts | Full | — | — | — | — | — | — | — |

Two rules sit on top of the matrix:

1. New records post immediately. Any **edit, cancellation, or adjustment** of a posted record — anywhere in the system — becomes an approval request to Super office.
2. Office is view-everything, edit-nothing, with a single exception: creating return records (which themselves require Super approval).

---

## 2. Master data (catalog) — Super office only

Only Super office creates catalog items. Every catalog form asks for a **minimum stock level** (drives low-stock alerts) and has an active/inactive toggle. Items are deactivated, never deleted.

### 2.1 Raw date types
Name, code. Unit of stock: **carton of 25 kg**.

### 2.2 Sorted date types
Name, code. Unit of stock: **carton of 20 kg**. Flag: sellable in bulk (yes — the company sells sorted dates directly as well).

### 2.3 Product models (finished goods)
- Name / SKU
- Sorted date type consumed
- Consumer boxes per master carton
- Net weight per consumer box (kg) — the system displays computed net kg per master carton = boxes × box weight
- Shelf life (months) — used to auto-fill expiry dates at packing
- Minimum stock level (in master cartons)
- **BOM lines**, each: packaging material + quantity + basis (per box / per master carton). Typical model: bottom 1 per box, cover 1 per box, stickers 1 or 2 per box, food tray 0 or 1 per box, master carton 1 per master carton. The per-box sticker count and the optional food tray are exactly where models differ, so they are plain fields, not assumptions.

### 2.4 Packaging materials
Name, unit (piece), minimum stock level. Master cartons, bottoms, covers, food trays and stickers are all items here.

### 2.5 Locations
Name, type (headquarters / rented cold room / other), address. All stock families exist per location.

### 2.6 Customers
Created by **Sales** on the spot when registering a sale, or from the customer list (chosen default — see section 14). Fields: name, phone, notes. Editing or deactivating a customer requires Super approval. There is no stored price list: every price is typed manually per sale, because each customer has his own price.

### 2.7 Suppliers
Created by **Purchasing** (chosen default — see section 14). Name, phone. Required on raw purchases so batch traceability reaches back to the source.

### 2.8 Agents
For agency workers. Created by HR, requires Super approval, same as workers.

---

## 3. Stock model

Stock is held per **item × location × batch** with two numbers: on hand and reserved. Available = on hand − reserved.

Four stock families, all tracked per location and all transferable by Logistics:

| Family | Unit |
|---|---|
| Raw dates | carton of 25 kg |
| Sorted dates | carton of 20 kg |
| Finished goods | master carton |
| Packaging materials | piece |

Stock is never edited directly. It only changes through documents (purchase, sorting, packing, delivery, transfer, approved return, approved adjustment), so every movement has an explanation, an author, and a timestamp.

---

## 4. Batches and traceability (full tracking + expiry)

- **Raw batch** — created by every raw purchase: `RAW-YYYYMMDD-###`, storing supplier, raw type, cartons, receive date, location.
- **Sorted batch** — created by every sorting entry: `SRT-…`, linked to the raw batch consumed. One sorting entry can create several sorted batches (one per output type).
- **Finished batch** — created by every packing entry: `FIN-…`, linked to the sorted batch consumed, with production date (default today) and expiry date auto-filled as production + model shelf life, editable.

The chain FIN → SRT → RAW → supplier means any master carton can be traced to the farm delivery it came from in one click — for complaints, recalls, and export paperwork.

FEFO everywhere: whenever the system suggests a batch (deliveries, packing input), it proposes the earliest expiry / oldest batch first. Finished batches inside the expiry warning window (setting, default 60 days) appear on the Logistics and Office dashboards.

---

## 5. Module specifications

### 5.1 Purchasing
Screens: new raw purchase, new materials receipt, purchase history, stock overview, low-stock alerts.

- **New raw purchase**: supplier, raw type, cartons (25 kg each), receive date, destination location, notes → creates the raw batch and adds stock. Posts immediately.
- **New materials receipt**: material, quantity, supplier, destination location, date. Posts immediately.
- Purchasing sees all stock and everything related to purchases, but cannot create catalog items — if a new type of date or material arrives, Super office adds it to the catalog first.

### 5.2 Sorting
Screen: new sorting entry.

Fields: location, raw type, raw batch (oldest suggested), cartons taken, then an **outputs table** — one row per sorted type produced (the type changes at sorting: raw A can give sorted B and sorted C), each row: sorted type + cartons of 20 kg.

On save (posts immediately):
- raw kg = cartons taken × 25
- sorted kg = Σ (output cartons × 20)
- **sorting loss kg = raw kg − sorted kg** (negative is blocked as an input error), yield % displayed
- raw stock down, sorted stock up under new SRT batches linked to the raw batch.

### 5.3 Packing
Screen: new packing entry.

Fields: location, product model, sorted batch consumed + cartons used, master cartons produced, **damaged materials table** (material + quantity), production date.

On save (posts immediately):
- sorted stock down; finished batch FIN created, expiry auto-filled from shelf life
- **materials auto-deducted** from that location's stock: for each BOM line — per-box lines consume (master cartons × boxes per master carton × qty), per-master-carton lines consume (master cartons × qty) — plus everything entered in the damaged table
- **date waste kg = (cartons used × 20) − (master cartons × boxes per MC × box weight)**. Negative is blocked; waste above the threshold (setting) is flagged on the entry and shown to Super office.

### 5.4 Sales
Screens: new sale, my sales, all sales.

**New sale**: customer (pick or add new), salesman (a worker who has a commission rate; defaults to the logged-in user when they are a salesman), source location, then lines: product — either a finished model (in master cartons) or a bulk sorted type (in 20 kg cartons) — quantity, and unit price typed manually (each customer has his own price).

On save (posts immediately) the quantities become **reserved** at that location: they show as unavailable to everyone, so the same stock can never be sold twice, but nothing is deducted yet.

Statuses: **Reserved → Delivered** (set by Logistics, and only then is stock deducted) or **Cancelled** (request → Super approval; the reservation is released). Sales are never deleted.

Commission = salesman's % × sale total, counted only when the sale reaches Delivered, feeding the commission report.

### 5.5 Logistics
Screens: stock by location, pending deliveries, transfers, expiry watch.

- **Deliveries**: list of Reserved sales → confirm delivery: pick the batches (earliest expiry suggested), confirm → stock deducted, sale becomes Delivered, timestamped. This confirmation is the moment stock actually leaves the system.
- **Transfers (two-step)**: create transfer (from location, to location, lines: item + batch + quantity) → stock leaves the source and sits **in transit** → the receiving side confirms the quantities actually received → stock lands at the destination. Any shortfall automatically becomes a pending stock adjustment for Super office with the transfer referenced, so losses in transit are visible instead of silent.

### 5.6 Office
View-only access to every module and full access to reports, with one write ability: **returns**.

- **Customer return**: customer, related sale (optional), lines (item, quantity, batch if known), reason, action (restock to a chosen location / write off) → pending Super approval → on approval the stock movement executes.
- **Supplier return** (raw or materials back to a supplier): same pattern.

### 5.7 HR

**Workers** — add worker → pending Super approval. Fields: name, department/role, employment type (permanent / agency + which agent), salary type (monthly / daily), monthly salary or daily rate, commission % (asked when the worker is a salesman), phone, active. Deactivation (never deletion) also goes through approval, so payroll and attendance history stays intact.

**Attendance** — daily grid, one row per active worker: Present / Absent + overtime hours. Marked manually by HR. Same-day corrections are free; changing a past day is an edit → approval.

**Payroll** — monthly run:
- permanent, monthly salary: salary − (absent days × absence deduction) + (overtime hours × overtime rate)
- permanent, daily rate: present days × daily rate + (overtime hours × overtime rate)
- agency workers: grouped per agent into an **agent statement** — per worker, present days × daily rate, totalled per agent. That total is what the company owes the agent; the agent pays his workers himself.

**Pay settings** (overtime rate, absence deduction, default daily rate): Super office only. Per-worker rates live on the worker record, and editing a worker requires approval anyway.

### 5.8 Super office
Everything above, plus: the approvals inbox, catalog management, settings (pay rates, packing waste threshold, expiry warning window), user accounts and role assignment, the audit log, stock count review — full access and final say on all of it.

---

## 6. Approvals

Posts immediately, no waiting: raw purchases, material receipts, sorting entries, packing entries, sales, transfers, delivery confirmations, attendance marking.

Requires Super office approval before taking effect:
- editing any posted record, anywhere
- cancelling a sale
- stock count adjustments and transfer shortfalls
- returns (customer and supplier)
- manual waste write-offs
- adding or deactivating workers and agents
- editing or deactivating customers

An approval request stores: who asked, when, the before → after values, and Super's decision with an optional note. Nothing changes until approved; rejected requests stay visible in history.

---

## 7. Stock counts

Count session: pick a location (optionally one stock family) → enter counted quantities per item/batch → the system lists variances against book stock → every variance becomes a pending adjustment → Super approves → stock corrected. The whole session, the variances, and the decisions are all kept.

---

## 8. Audit log and data safety

Every create, edit request, approval, rejection, delivery confirmation, transfer, and login is recorded: user, timestamp, action, before → after values. Nothing in the system is ever hard-deleted — records are cancelled or deactivated, items and workers included. The audit log is visible to Super office only. In a stock-heavy business this is the main anti-theft and anti-mistake tool.

---

## 9. Alerts

- **Low stock**: any item at or below its minimum level → Purchasing + Super dashboards.
- **Expiry**: finished batches inside the warning window → Logistics + Office dashboards.
- **Pending approvals** → Super office.
- **Reserved sales awaiting delivery** → Logistics.

---

## 10. Reports (Office + Super office)

Stock by location / item / batch · sorting yield per batch and per raw type · packing waste and damaged materials · sales by customer / salesman / product · commissions per salesman (delivered sales only) · attendance summary · payroll and agent statements · losses overview (sorting loss + packing waste + write-offs) · expiry report · traceability lookup by batch code. Each department additionally sees the reports of its own module.

---

## 11. Data model (tables)

users · workers · agents · roles · locations · suppliers · customers ·
raw_types · sorted_types · product_models · bom_lines · materials ·
batches (kind: raw / sorted / finished, expiry) · batch_links (parent → child) ·
stock (item kind + id, location, batch, on_hand, reserved) ·
stock_movements (the immutable ledger — every change references its source document) ·
purchases · material_receipts · sorting_entries · sorting_outputs ·
packing_entries · packing_damaged · sales · sale_lines · deliveries ·
transfers · transfer_lines · returns · return_lines ·
stock_counts · count_lines · adjustments · approval_requests ·
attendance · payroll_runs · payslips · agent_statements ·
settings · alerts · audit_log

Implementation note: keep stock changes as immutable rows in stock_movements so on-hand quantities are always reconstructable and auditable; the stock table is just the running total.

---

## 12. Security and deployment

Hosted on the company's main server and exposed to the internet, so:

- HTTPS only, with a valid certificate
- every request permission-checked **on the server** per role — never rely on hidden buttons in the UI
- accounts created by Super office only, one per worker, no self-registration
- strong password rules, session timeout, rate-limited login attempts
- daily automated database backups stored off the server
- the audit log as the tamper record

---

## 13. Deferred to phase 2 (agreed)

Customer balances and debts, supplier payments, expenses and accounting, payment status on sales. Prices and commission rates are still captured now so phase 2 has the data ready.

---

## 14. Chosen defaults — confirm or change

1. Sales can create new customers on the spot; editing or deactivating one needs approval.
2. Purchasing can create suppliers (needed so batch traceability reaches the source).
3. Expiry = production date + model shelf life, editable at packing time.
4. Sales reserve stock at item + location level; the exact batches are picked by Logistics at delivery, earliest expiry suggested.
5. Sorting outputs are whole 20 kg cartons; any remainder counts as sorting loss.
6. Transfers are two-step: dispatch, then the receiver confirms.
7. Attendance is marked manually by HR — no clock-in device.
