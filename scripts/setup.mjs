#!/usr/bin/env node
// One-command first-time setup: creates .env with a fresh secret, applies the
// database migrations and loads demo data (roles, catalog, materials, opening stock)
// so the whole raw -> sorting -> packing -> sale -> delivery flow can be tried.
// Safe to re-run: it never overwrites an existing .env, and every seed/import script upserts throughout so
// re-running against an already-populated database only adds/updates, never
// duplicates or deletes.

import { execSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { existsSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const envPath = join(root, ".env");

function run(cmd) {
  console.log(`\n> ${cmd}`);
  execSync(cmd, { cwd: root, stdio: "inherit" });
}

console.log("Date Company System - setup\n");

if (existsSync(envPath)) {
  console.log("- .env already exists, keeping it");
} else {
  const secret = randomBytes(32).toString("hex");
  writeFileSync(
    envPath,
    `DATABASE_URL="file:./dev.db"\nJWT_SECRET="${secret}"\n`,
    { mode: 0o600 }
  );
  console.log("- created .env with a freshly generated JWT_SECRET");
}

run("npx prisma migrate deploy");
run("npx prisma generate");
run("npx tsx scripts/seed.ts");

console.log("\n----------------------------------------------------------");
console.log(" Setup finished. Start the system with:   npm run dev");
console.log(" Then open:  http://localhost:3000");
console.log("----------------------------------------------------------");
