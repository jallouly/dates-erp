#!/usr/bin/env node
// Integrity check run by the Windows launchers before starting the system.
// A missing config file does NOT crash the app - it silently produces an
// unstyled white page - so we verify everything is in place up front and
// explain problems in plain language instead.

import { existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const afterInstall = process.argv.includes("--after-install");

// Files the app silently misbehaves without (styling, config, database schema).
const CRITICAL_FILES = [
  "package.json",
  "next.config.mjs",
  "postcss.config.mjs",       // without this: white, unstyled pages
  "tailwind.config.ts",       // without this: white, unstyled pages
  "src/app/globals.css",
  "src/app/layout.tsx",
  "config/prisma/schema.prisma",
  "scripts/seed.ts",
];

// Packages that must exist after npm install for pages to be styled at all.
const CRITICAL_PACKAGES = ["next", "tailwindcss", "postcss", "@prisma/client"];

const missingFiles = CRITICAL_FILES.filter((f) => !existsSync(join(root, f)));
const missingPackages = CRITICAL_PACKAGES.filter(
  (p) => !existsSync(join(root, "node_modules", p, "package.json"))
);

if (missingFiles.length === 0 && missingPackages.length === 0) {
  if (afterInstall) console.log("Integrity check passed - all files in place.");
  process.exit(0);
}

console.log("");
console.log("  ==================================================");
console.log("     THE FOLDER IS INCOMPLETE - EASY TO FIX");
console.log("  ==================================================");
console.log("");
if (missingFiles.length > 0) {
  console.log("  These files are missing from the folder:");
  for (const f of missingFiles) console.log(`     - ${f}`);
  console.log("");
  console.log("  This happens when the .zip was not fully");
  console.log("  extracted. To fix it:");
  console.log("");
  console.log("    1. Delete this whole folder");
  console.log("    2. Right-click the original .zip file and");
  console.log("       choose  Extract All...  (do not drag files");
  console.log("       out of the zip window)");
  console.log("    3. In the NEW folder, double-click");
  console.log("       1 - INSTALL FIRST, then 2 - START THE SYSTEM");
}
if (missingPackages.length > 0) {
  console.log("  These downloaded components are missing:");
  for (const p of missingPackages) console.log(`     - ${p}`);
  console.log("");
  console.log("  To fix it, double-click  1 - INSTALL FIRST  again");
  console.log("  while connected to the internet, and wait for");
  console.log("  FINISHED.");
}
console.log("");
console.log("  If it still does not work, send a photo of this");
console.log("  window to Aziz.");
console.log("  ==================================================");
console.log("");
process.exit(1);
