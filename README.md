# Dates ERP: Operations System for a Date-Processing Company

A full operations and management system I built for a **real client**: a dates-processing business in Tunisia. It covers the whole chain from buying raw dates to delivering packed boxes, with batch traceability, stock, approvals, HR and payroll. I delivered it as a self-contained Windows package that runs on the office PC.

> Published with the client's permission. This public copy uses **demo data**: the client's real product catalog and business documents are not included.

![Dashboard](screenshots/dashboard.png)

## What it does
- **Production chain:** raw purchases → sorting into grades → packing into finished products → sales → deliveries and transfers between locations → returns.
- **Batch traceability with FEFO.** Every carton belongs to a batch with dates and expiry. Packing consumes the batches that expire first, so any finished box can be traced back to the raw purchase and supplier it came from.
- **Stock** per item, location and batch (on hand / reserved / available), stock counts, low-stock alerts.
- **Bill of materials:** each product model lists its packaging materials (boxes, covers, trays, stickers, master cartons), consumed automatically when packing.
- **8 roles** (Super, Office, HR, Sales, Purchasing, Sorting, Packing, Logistics) with a server-enforced permission matrix, including scoped rights such as "view own sales only".
- **Approval workflows:** sensitive changes (editing customers, deactivating workers, corrections) create requests that Super or Office approves or rejects.
- **Audit log** of who did what.
- **HR:** workers and agents, attendance (shifts, leave types, overtime), monthly and daily payroll with commissions.
- **Reports.**

| Stock by batch | Users & roles | Attendance |
|---|---|---|
| ![Stock](screenshots/stock.png) | ![Users](screenshots/users-roles.png) | ![Attendance](screenshots/attendance.png) |

| Packing | Approvals | Product models & BOM |
|---|---|---|
| ![Packing](screenshots/packing.png) | ![Approvals](screenshots/approvals.png) | ![Product models](screenshots/product-models.png) |

## Stack
Next.js 15 (App Router, Server Actions) · React 19 · TypeScript · Prisma + SQLite (54 models, versioned migrations) · Zod · jose (JWT) · bcrypt · Tailwind

## Security
- **Authentication:** bcrypt (cost 12), password policy (10+ characters, mixed case, digit), HS256 JWT in an `httpOnly` / `sameSite=lax` / `secure` cookie, 8-hour sessions. The app refuses to start without `JWT_SECRET`; the installer generates a random one and writes `.env` with mode 600.
- **Authorization on the server, every time.** Every server action checks the user's role against the permission matrix ([`src/lib/permissions.ts`](src/lib/permissions.ts)). The UI hiding a button is never the only protection.
- **Instant revocation:** the role and the `active` flag are re-read from the database on every request, so deactivating a user or changing their role takes effect immediately, not when their token expires.
- **Login protection:** per-account lockout (5 failures / 15 min) plus a per-IP limit, timing-safe for unknown usernames, and error codes instead of free text in the URL.
- **Validation:** Zod schemas on all inputs; Prisma only (no raw SQL).
- **Headers:** CSP (`frame-ancestors 'none'`, `object-src 'none'`), X-Frame-Options, nosniff, Referrer-Policy, Permissions-Policy, HSTS in production. `X-Powered-By` removed.
- **Dependencies:** `npm audit`: 0 vulnerabilities (upgraded Next 14 → 15.5, Zod and PostCSS).
- **No default passwords:** the demo seed generates random passwords and prints them once.

The full audit and what changed after it: [docs/security.md](docs/security.md).

## Run it
Requires Node.js 20+.
```bash
npm install
npm run setup      # creates .env with a random JWT secret, migrates, loads demo data, prints logins
npm run build && npm start
```
Open http://localhost:3000 and sign in with the `super` password printed by setup. The demo has two locations, a supplier, workers, packaging stock and 200 cartons of raw dates, so you can run the whole raw → sorting → packing → sale → delivery flow.

## Docs
- [`docs/date-company-system-spec.md`](docs/date-company-system-spec.md): the functional spec I wrote with the client: modules, permission matrix, approval rules.
- [`docs/Date-Company-System-User-Guide.pdf`](docs/Date-Company-System-User-Guide.pdf): the end-user guide I delivered with the system. It describes the Windows package and its original default logins; this public version generates passwords instead.
- [`docs/security.md`](docs/security.md): security audit and hardening.

## Author
**Mohamed Aziz Jallouli**, Cyber Security Engineering student at Xiamen University Malaysia.
[LinkedIn](https://www.linkedin.com/in/mohamed-aziz-jallouli) · [GitHub](https://github.com/jallouly)
