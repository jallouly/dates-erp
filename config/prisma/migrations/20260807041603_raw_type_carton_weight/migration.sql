-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_RawType" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "cartonWeightKg" REAL NOT NULL DEFAULT 25,
    "minStock" REAL NOT NULL DEFAULT 0,
    "active" BOOLEAN NOT NULL DEFAULT true
);
INSERT INTO "new_RawType" ("active", "code", "id", "minStock", "name") SELECT "active", "code", "id", "minStock", "name" FROM "RawType";
DROP TABLE "RawType";
ALTER TABLE "new_RawType" RENAME TO "RawType";
CREATE UNIQUE INDEX "RawType_code_key" ON "RawType"("code");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
