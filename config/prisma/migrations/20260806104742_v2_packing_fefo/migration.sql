-- CreateTable
CREATE TABLE "PackingEntrySortedBatch" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "packingEntryId" TEXT NOT NULL,
    "sortedBatchId" TEXT NOT NULL,
    "cartons" REAL NOT NULL,
    CONSTRAINT "PackingEntrySortedBatch_packingEntryId_fkey" FOREIGN KEY ("packingEntryId") REFERENCES "PackingEntry" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "PackingEntrySortedBatch_sortedBatchId_fkey" FOREIGN KEY ("sortedBatchId") REFERENCES "Batch" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_PackingEntry" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "locationId" TEXT NOT NULL,
    "productModelId" TEXT NOT NULL,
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
    CONSTRAINT "PackingEntry_finishedBatchId_fkey" FOREIGN KEY ("finishedBatchId") REFERENCES "Batch" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
INSERT INTO "new_PackingEntry" ("cartonsUsed", "createdAt", "createdByUserId", "finishedBatchId", "id", "locationId", "masterCartonsProduced", "packetsProduced", "productModelId", "productionDate", "sortedBatchId", "wasteFlagged", "wasteKg") SELECT "cartonsUsed", "createdAt", "createdByUserId", "finishedBatchId", "id", "locationId", "masterCartonsProduced", "packetsProduced", "productModelId", "productionDate", "sortedBatchId", "wasteFlagged", "wasteKg" FROM "PackingEntry";
DROP TABLE "PackingEntry";
ALTER TABLE "new_PackingEntry" RENAME TO "PackingEntry";
CREATE UNIQUE INDEX "PackingEntry_finishedBatchId_key" ON "PackingEntry"("finishedBatchId");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
