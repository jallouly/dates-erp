-- AlterTable
ALTER TABLE "DateVariety" ADD COLUMN "code" TEXT;

-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_SortedType" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "varietyId" TEXT NOT NULL,
    "grade" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "cartonWeightKg" REAL NOT NULL DEFAULT 20,
    "sellableBulk" BOOLEAN NOT NULL DEFAULT false,
    "minStock" REAL NOT NULL DEFAULT 0,
    "active" BOOLEAN NOT NULL DEFAULT true,
    CONSTRAINT "SortedType_varietyId_fkey" FOREIGN KEY ("varietyId") REFERENCES "DateVariety" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
INSERT INTO "new_SortedType" ("active", "grade", "id", "minStock", "name", "sellableBulk", "varietyId") SELECT "active", "grade", "id", "minStock", "name", "sellableBulk", "varietyId" FROM "SortedType";
DROP TABLE "SortedType";
ALTER TABLE "new_SortedType" RENAME TO "SortedType";
CREATE UNIQUE INDEX "SortedType_varietyId_grade_key" ON "SortedType"("varietyId", "grade");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;

-- CreateIndex
CREATE UNIQUE INDEX "DateVariety_code_key" ON "DateVariety"("code");

