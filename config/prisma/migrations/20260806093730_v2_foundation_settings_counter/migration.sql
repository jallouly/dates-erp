-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_Settings" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT DEFAULT 1,
    "overtimeRate" REAL NOT NULL DEFAULT 0,
    "absenceDeduction" REAL NOT NULL DEFAULT 0,
    "defaultDailyRate" REAL NOT NULL DEFAULT 0,
    "packingWasteThresholdKg" REAL NOT NULL DEFAULT 0,
    "expiryWarningDays" INTEGER NOT NULL DEFAULT 60,
    "companyEmployeeSeq" INTEGER NOT NULL DEFAULT 1
);
INSERT INTO "new_Settings" ("absenceDeduction", "defaultDailyRate", "expiryWarningDays", "id", "overtimeRate", "packingWasteThresholdKg") SELECT "absenceDeduction", "defaultDailyRate", "expiryWarningDays", "id", "overtimeRate", "packingWasteThresholdKg" FROM "Settings";
DROP TABLE "Settings";
ALTER TABLE "new_Settings" RENAME TO "Settings";
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
