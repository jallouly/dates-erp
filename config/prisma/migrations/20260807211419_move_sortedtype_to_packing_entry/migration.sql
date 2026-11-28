-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_Material" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "itemId" TEXT,
    "size" TEXT,
    "variety" TEXT,
    "boxSizeId" TEXT,
    "name" TEXT NOT NULL,
    "kind" TEXT NOT NULL DEFAULT 'PACKING_MATERIAL',
    "unit" TEXT NOT NULL DEFAULT 'piece',
    "minStock" REAL NOT NULL DEFAULT 0,
    "active" BOOLEAN NOT NULL DEFAULT true,
    CONSTRAINT "Material_itemId_fkey" FOREIGN KEY ("itemId") REFERENCES "MaterialItem" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "Material_boxSizeId_fkey" FOREIGN KEY ("boxSizeId") REFERENCES "BoxSize" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
INSERT INTO "new_Material" ("active", "id", "itemId", "kind", "minStock", "name", "size", "unit", "variety") SELECT "active", "id", "itemId", "kind", "minStock", "name", "size", "unit", "variety" FROM "Material";
DROP TABLE "Material";
ALTER TABLE "new_Material" RENAME TO "Material";
CREATE UNIQUE INDEX "Material_itemId_size_variety_key" ON "Material"("itemId", "size", "variety");
CREATE TABLE "new_PackingEntry" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "locationId" TEXT NOT NULL,
    "productModelId" TEXT NOT NULL,
    "sortedTypeId" TEXT NOT NULL,
    "sortedBatchId" TEXT,
    "cartonsUsed" REAL NOT NULL,
    "masterCartonsProduced" REAL NOT NULL,
    "packetsProduced" REAL NOT NULL,
    "productionDate" DATETIME NOT NULL,
    "finishedBatchId" TEXT NOT NULL,
    "wasteKg" REAL NOT NULL,
    "wasteFlagged" BOOLEAN NOT NULL DEFAULT false,
    "createdByUserId" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "PackingEntry_locationId_fkey" FOREIGN KEY ("locationId") REFERENCES "Location" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "PackingEntry_productModelId_fkey" FOREIGN KEY ("productModelId") REFERENCES "ProductModel" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "PackingEntry_sortedTypeId_fkey" FOREIGN KEY ("sortedTypeId") REFERENCES "SortedType" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "PackingEntry_finishedBatchId_fkey" FOREIGN KEY ("finishedBatchId") REFERENCES "Batch" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
-- Backfill: historical entries didn't record which grade they consumed
-- separately, since it used to be fixed by the product model. Pull it from
-- the (still-intact, not-yet-redefined) ProductModel table it pointed to —
-- accurate for every existing entry, since that was genuinely what was
-- consumed at the time.
INSERT INTO "new_PackingEntry" ("id", "locationId", "productModelId", "sortedTypeId", "sortedBatchId", "cartonsUsed", "masterCartonsProduced", "packetsProduced", "productionDate", "finishedBatchId", "wasteKg", "wasteFlagged", "createdByUserId", "createdAt")
SELECT pe."id", pe."locationId", pe."productModelId", pm."sortedTypeId", pe."sortedBatchId", pe."cartonsUsed", pe."masterCartonsProduced", pe."packetsProduced", pe."productionDate", pe."finishedBatchId", pe."wasteKg", pe."wasteFlagged", pe."createdByUserId", pe."createdAt"
FROM "PackingEntry" pe
JOIN "ProductModel" pm ON pm."id" = pe."productModelId";
DROP TABLE "PackingEntry";
ALTER TABLE "new_PackingEntry" RENAME TO "PackingEntry";
CREATE UNIQUE INDEX "PackingEntry_finishedBatchId_key" ON "PackingEntry"("finishedBatchId");
CREATE TABLE "new_ProductModel" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "sku" TEXT NOT NULL,
    "boxSizeId" TEXT NOT NULL,
    "minStockMasterCartons" REAL NOT NULL DEFAULT 0,
    "active" BOOLEAN NOT NULL DEFAULT true,
    CONSTRAINT "ProductModel_boxSizeId_fkey" FOREIGN KEY ("boxSizeId") REFERENCES "BoxSize" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
INSERT INTO "new_ProductModel" ("active", "boxSizeId", "id", "minStockMasterCartons", "name", "sku") SELECT "active", "boxSizeId", "id", "minStockMasterCartons", "name", "sku" FROM "ProductModel";
DROP TABLE "ProductModel";
ALTER TABLE "new_ProductModel" RENAME TO "ProductModel";
CREATE UNIQUE INDEX "ProductModel_sku_key" ON "ProductModel"("sku");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;

