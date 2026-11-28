-- CreateTable
CREATE TABLE "MaterialItem" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT true
);

-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_Customer" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "customerId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "phone" TEXT,
    "notes" TEXT,
    "salesmanWorkerId" TEXT,
    "active" BOOLEAN NOT NULL DEFAULT true,
    CONSTRAINT "Customer_salesmanWorkerId_fkey" FOREIGN KEY ("salesmanWorkerId") REFERENCES "Worker" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
-- Backfill: existing customers get a sequential CUS0001... ID (order doesn't
-- matter functionally, just needs to be deterministic and unique) so the
-- NOT NULL unique constraint below doesn't reject the migration.
INSERT INTO "new_Customer" ("id", "customerId", "name", "phone", "notes", "salesmanWorkerId", "active")
SELECT "id", 'CUS' || substr('0000' || (ROW_NUMBER() OVER (ORDER BY "id")), -4, 4),
       "name", "phone", "notes", "salesmanWorkerId", "active"
FROM "Customer";
DROP TABLE "Customer";
ALTER TABLE "new_Customer" RENAME TO "Customer";
CREATE UNIQUE INDEX "Customer_customerId_key" ON "Customer"("customerId");
CREATE TABLE "new_Material" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "itemId" TEXT,
    "size" TEXT,
    "variety" TEXT,
    "name" TEXT NOT NULL,
    "kind" TEXT NOT NULL DEFAULT 'PACKING_MATERIAL',
    "unit" TEXT NOT NULL DEFAULT 'piece',
    "minStock" REAL NOT NULL DEFAULT 0,
    "active" BOOLEAN NOT NULL DEFAULT true,
    CONSTRAINT "Material_itemId_fkey" FOREIGN KEY ("itemId") REFERENCES "MaterialItem" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
INSERT INTO "new_Material" ("active", "id", "kind", "minStock", "name", "unit") SELECT "active", "id", "kind", "minStock", "name", "unit" FROM "Material";
DROP TABLE "Material";
ALTER TABLE "new_Material" RENAME TO "Material";
CREATE UNIQUE INDEX "Material_itemId_size_variety_key" ON "Material"("itemId", "size", "variety");
CREATE TABLE "new_Settings" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT DEFAULT 1,
    "overtimeRate" REAL NOT NULL DEFAULT 0,
    "absenceDeduction" REAL NOT NULL DEFAULT 0,
    "defaultDailyRate" REAL NOT NULL DEFAULT 0,
    "packingWasteThresholdKg" REAL NOT NULL DEFAULT 0,
    "expiryWarningDays" INTEGER NOT NULL DEFAULT 60,
    "companyEmployeeSeq" INTEGER NOT NULL DEFAULT 1,
    "customerSeq" INTEGER NOT NULL DEFAULT 1,
    "supplierSeq" INTEGER NOT NULL DEFAULT 1
);
-- Advance the counters past however many rows were just backfilled above/
-- below, so the next auto-generated ID doesn't collide with a backfilled one.
INSERT INTO "new_Settings" ("id", "overtimeRate", "absenceDeduction", "defaultDailyRate", "packingWasteThresholdKg", "expiryWarningDays", "companyEmployeeSeq", "customerSeq", "supplierSeq")
SELECT "id", "overtimeRate", "absenceDeduction", "defaultDailyRate", "packingWasteThresholdKg", "expiryWarningDays", "companyEmployeeSeq",
       (SELECT COUNT(*) FROM "Customer") + 1,
       (SELECT COUNT(*) FROM "Supplier") + 1
FROM "Settings";
DROP TABLE "Settings";
ALTER TABLE "new_Settings" RENAME TO "Settings";
CREATE TABLE "new_Supplier" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "supplierId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "phone" TEXT,
    "category" TEXT,
    "active" BOOLEAN NOT NULL DEFAULT true
);
-- Backfill: same reasoning as Customer above.
INSERT INTO "new_Supplier" ("id", "supplierId", "name", "phone", "active")
SELECT "id", 'SUP' || substr('0000' || (ROW_NUMBER() OVER (ORDER BY "id")), -4, 4),
       "name", "phone", "active"
FROM "Supplier";
DROP TABLE "Supplier";
ALTER TABLE "new_Supplier" RENAME TO "Supplier";
CREATE UNIQUE INDEX "Supplier_supplierId_key" ON "Supplier"("supplierId");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;

-- CreateIndex
CREATE UNIQUE INDEX "MaterialItem_name_key" ON "MaterialItem"("name");
