-- CreateTable
CREATE TABLE "BoxSize" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "netWeightPerBoxKg" REAL NOT NULL,
    "boxesPerMasterCarton" INTEGER NOT NULL,
    "shelfLifeMonths" INTEGER NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT true
);

-- Backfill: one BoxSize per distinct (weight, boxes/carton, shelf life)
-- combination already present on existing ProductModel rows. Deterministic
-- and lossless — unlike DateVariety.code (which had to pick one value out of
-- several conflicting ones), these three values already live directly on
-- each ProductModel row, so there's no ambiguity to resolve.
INSERT INTO "BoxSize" ("id", "name", "netWeightPerBoxKg", "boxesPerMasterCarton", "shelfLifeMonths", "active")
SELECT DISTINCT
    lower(hex(randomblob(16))),
    "netWeightPerBoxKg" || 'kg Box (' || "boxesPerMasterCarton" || '/mc, ' || "shelfLifeMonths" || 'mo)',
    "netWeightPerBoxKg",
    "boxesPerMasterCarton",
    "shelfLifeMonths",
    true
FROM "ProductModel";

-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_ProductModel" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "sku" TEXT NOT NULL,
    "boxSizeId" TEXT NOT NULL,
    "sortedTypeId" TEXT NOT NULL,
    "minStockMasterCartons" REAL NOT NULL DEFAULT 0,
    "active" BOOLEAN NOT NULL DEFAULT true,
    CONSTRAINT "ProductModel_boxSizeId_fkey" FOREIGN KEY ("boxSizeId") REFERENCES "BoxSize" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "ProductModel_sortedTypeId_fkey" FOREIGN KEY ("sortedTypeId") REFERENCES "SortedType" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
INSERT INTO "new_ProductModel" ("id", "name", "sku", "boxSizeId", "sortedTypeId", "minStockMasterCartons", "active")
SELECT pm."id", pm."name", pm."sku", bs."id", pm."sortedTypeId", pm."minStockMasterCartons", pm."active"
FROM "ProductModel" pm
JOIN "BoxSize" bs
  ON bs."netWeightPerBoxKg" = pm."netWeightPerBoxKg"
 AND bs."boxesPerMasterCarton" = pm."boxesPerMasterCarton"
 AND bs."shelfLifeMonths" = pm."shelfLifeMonths";
DROP TABLE "ProductModel";
ALTER TABLE "new_ProductModel" RENAME TO "ProductModel";
CREATE UNIQUE INDEX "ProductModel_sku_key" ON "ProductModel"("sku");
CREATE UNIQUE INDEX "ProductModel_boxSizeId_sortedTypeId_key" ON "ProductModel"("boxSizeId", "sortedTypeId");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;

-- CreateIndex
CREATE UNIQUE INDEX "BoxSize_name_key" ON "BoxSize"("name");

-- CreateIndex
CREATE UNIQUE INDEX "BomLine_productModelId_materialId_key" ON "BomLine"("productModelId", "materialId");
