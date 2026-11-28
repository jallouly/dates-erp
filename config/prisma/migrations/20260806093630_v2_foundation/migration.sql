/*
  Warnings:

  - You are about to drop the column `present` on the `Attendance` table. All the data in the column will be lost.
  - You are about to drop the column `department` on the `Worker` table. All the data in the column will be lost.
  - Added the required column `codePrefix` to the `Agent` table without a default value. This is not possible if the table is not empty.
  - Added the required column `status` to the `Attendance` table without a default value. This is not possible if the table is not empty.
  - Added the required column `packetsProduced` to the `PackingEntry` table without a default value. This is not possible if the table is not empty.
  - Added the required column `returnDate` to the `Return` table without a default value. This is not possible if the table is not empty.
  - Added the required column `grade` to the `SortedType` table without a default value. This is not possible if the table is not empty.
  - Added the required column `varietyId` to the `SortedType` table without a default value. This is not possible if the table is not empty.
  - Added the required column `departmentId` to the `Worker` table without a default value. This is not possible if the table is not empty.
  - Added the required column `employeeId` to the `Worker` table without a default value. This is not possible if the table is not empty.
  - Added the required column `joinDate` to the `Worker` table without a default value. This is not possible if the table is not empty.
  - Added the required column `positionId` to the `Worker` table without a default value. This is not possible if the table is not empty.
  - Added the required column `shift` to the `Worker` table without a default value. This is not possible if the table is not empty.

*/
-- CreateTable
CREATE TABLE "Department" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT true
);

-- CreateTable
CREATE TABLE "Position" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT true
);

-- CreateTable
CREATE TABLE "Retailer" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT true
);

-- CreateTable
CREATE TABLE "RetailerBranch" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "retailerId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "address" TEXT,
    "active" BOOLEAN NOT NULL DEFAULT true,
    CONSTRAINT "RetailerBranch_retailerId_fkey" FOREIGN KEY ("retailerId") REFERENCES "Retailer" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "DateVariety" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT true
);

-- CreateTable
CREATE TABLE "MaterialRequisition" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "requestedByUserId" TEXT NOT NULL,
    "itemKind" TEXT NOT NULL,
    "rawTypeId" TEXT,
    "materialId" TEXT,
    "quantity" REAL NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'REQUESTED',
    "fulfilledByUserId" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "MaterialRequisition_requestedByUserId_fkey" FOREIGN KEY ("requestedByUserId") REFERENCES "User" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "MaterialRequisition_rawTypeId_fkey" FOREIGN KEY ("rawTypeId") REFERENCES "RawType" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "MaterialRequisition_materialId_fkey" FOREIGN KEY ("materialId") REFERENCES "Material" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "MaterialRequisition_fulfilledByUserId_fkey" FOREIGN KEY ("fulfilledByUserId") REFERENCES "User" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "DispatchOrder" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "createdByUserId" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'REQUESTED',
    "notes" TEXT,
    "updatedByUserId" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "DispatchOrder_createdByUserId_fkey" FOREIGN KEY ("createdByUserId") REFERENCES "User" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "DispatchOrder_updatedByUserId_fkey" FOREIGN KEY ("updatedByUserId") REFERENCES "User" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "DispatchOrderLine" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "dispatchOrderId" TEXT NOT NULL,
    "itemKind" TEXT NOT NULL,
    "productModelId" TEXT,
    "sortedTypeId" TEXT,
    "rawTypeId" TEXT,
    "quantity" REAL NOT NULL,
    CONSTRAINT "DispatchOrderLine_dispatchOrderId_fkey" FOREIGN KEY ("dispatchOrderId") REFERENCES "DispatchOrder" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "DispatchOrderLine_productModelId_fkey" FOREIGN KEY ("productModelId") REFERENCES "ProductModel" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "DispatchOrderLine_sortedTypeId_fkey" FOREIGN KEY ("sortedTypeId") REFERENCES "SortedType" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "DispatchOrderLine_rawTypeId_fkey" FOREIGN KEY ("rawTypeId") REFERENCES "RawType" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Task" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "notes" TEXT,
    "urgent" BOOLEAN NOT NULL DEFAULT false,
    "doneAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Task_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "ChatMessage" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "channelRole" TEXT NOT NULL,
    "senderUserId" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "ChatMessage_senderUserId_fkey" FOREIGN KEY ("senderUserId") REFERENCES "User" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_Agent" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "phone" TEXT,
    "codePrefix" TEXT NOT NULL,
    "nextSequence" INTEGER NOT NULL DEFAULT 1,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);
INSERT INTO "new_Agent" ("active", "createdAt", "id", "name", "phone") SELECT "active", "createdAt", "id", "name", "phone" FROM "Agent";
DROP TABLE "Agent";
ALTER TABLE "new_Agent" RENAME TO "Agent";
CREATE UNIQUE INDEX "Agent_codePrefix_key" ON "Agent"("codePrefix");
CREATE TABLE "new_Attendance" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "workerId" TEXT NOT NULL,
    "date" DATETIME NOT NULL,
    "status" TEXT NOT NULL,
    "overtimeHours" REAL NOT NULL DEFAULT 0,
    "remarks" TEXT,
    "markedByUserId" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "Attendance_workerId_fkey" FOREIGN KEY ("workerId") REFERENCES "Worker" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
INSERT INTO "new_Attendance" ("createdAt", "date", "id", "markedByUserId", "overtimeHours", "updatedAt", "workerId") SELECT "createdAt", "date", "id", "markedByUserId", "overtimeHours", "updatedAt", "workerId" FROM "Attendance";
DROP TABLE "Attendance";
ALTER TABLE "new_Attendance" RENAME TO "Attendance";
CREATE UNIQUE INDEX "Attendance_workerId_date_key" ON "Attendance"("workerId", "date");
CREATE TABLE "new_Customer" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "phone" TEXT,
    "notes" TEXT,
    "salesmanWorkerId" TEXT,
    "active" BOOLEAN NOT NULL DEFAULT true,
    CONSTRAINT "Customer_salesmanWorkerId_fkey" FOREIGN KEY ("salesmanWorkerId") REFERENCES "Worker" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
INSERT INTO "new_Customer" ("active", "id", "name", "notes", "phone") SELECT "active", "id", "name", "notes", "phone" FROM "Customer";
DROP TABLE "Customer";
ALTER TABLE "new_Customer" RENAME TO "Customer";
CREATE TABLE "new_Material" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "kind" TEXT NOT NULL DEFAULT 'PACKING_MATERIAL',
    "unit" TEXT NOT NULL DEFAULT 'piece',
    "minStock" REAL NOT NULL DEFAULT 0,
    "active" BOOLEAN NOT NULL DEFAULT true
);
INSERT INTO "new_Material" ("active", "id", "minStock", "name", "unit") SELECT "active", "id", "minStock", "name", "unit" FROM "Material";
DROP TABLE "Material";
ALTER TABLE "new_Material" RENAME TO "Material";
CREATE TABLE "new_PackingEntry" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "locationId" TEXT NOT NULL,
    "productModelId" TEXT NOT NULL,
    "sortedBatchId" TEXT NOT NULL,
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
INSERT INTO "new_PackingEntry" ("cartonsUsed", "createdAt", "createdByUserId", "finishedBatchId", "id", "locationId", "masterCartonsProduced", "productModelId", "productionDate", "sortedBatchId", "wasteFlagged", "wasteKg") SELECT "cartonsUsed", "createdAt", "createdByUserId", "finishedBatchId", "id", "locationId", "masterCartonsProduced", "productModelId", "productionDate", "sortedBatchId", "wasteFlagged", "wasteKg" FROM "PackingEntry";
DROP TABLE "PackingEntry";
ALTER TABLE "new_PackingEntry" RENAME TO "PackingEntry";
CREATE UNIQUE INDEX "PackingEntry_finishedBatchId_key" ON "PackingEntry"("finishedBatchId");
CREATE TABLE "new_Return" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "party" TEXT NOT NULL,
    "customerId" TEXT,
    "supplierId" TEXT,
    "retailerBranchId" TEXT,
    "relatedSaleId" TEXT,
    "returnDate" DATETIME NOT NULL,
    "reason" TEXT NOT NULL,
    "action" TEXT NOT NULL,
    "restockLocationId" TEXT,
    "createdByUserId" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Return_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "Customer" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "Return_supplierId_fkey" FOREIGN KEY ("supplierId") REFERENCES "Supplier" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "Return_retailerBranchId_fkey" FOREIGN KEY ("retailerBranchId") REFERENCES "RetailerBranch" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "Return_relatedSaleId_fkey" FOREIGN KEY ("relatedSaleId") REFERENCES "Sale" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "Return_restockLocationId_fkey" FOREIGN KEY ("restockLocationId") REFERENCES "Location" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
INSERT INTO "new_Return" ("action", "createdAt", "createdByUserId", "customerId", "id", "party", "reason", "relatedSaleId", "restockLocationId", "supplierId") SELECT "action", "createdAt", "createdByUserId", "customerId", "id", "party", "reason", "relatedSaleId", "restockLocationId", "supplierId" FROM "Return";
DROP TABLE "Return";
ALTER TABLE "new_Return" RENAME TO "Return";
CREATE TABLE "new_SortedType" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "varietyId" TEXT NOT NULL,
    "grade" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "sellableBulk" BOOLEAN NOT NULL DEFAULT false,
    "minStock" REAL NOT NULL DEFAULT 0,
    "active" BOOLEAN NOT NULL DEFAULT true,
    CONSTRAINT "SortedType_varietyId_fkey" FOREIGN KEY ("varietyId") REFERENCES "DateVariety" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
INSERT INTO "new_SortedType" ("active", "code", "id", "minStock", "name", "sellableBulk") SELECT "active", "code", "id", "minStock", "name", "sellableBulk" FROM "SortedType";
DROP TABLE "SortedType";
ALTER TABLE "new_SortedType" RENAME TO "SortedType";
CREATE UNIQUE INDEX "SortedType_code_key" ON "SortedType"("code");
CREATE UNIQUE INDEX "SortedType_varietyId_grade_key" ON "SortedType"("varietyId", "grade");
CREATE TABLE "new_Worker" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "employeeId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "departmentId" TEXT NOT NULL,
    "positionId" TEXT NOT NULL,
    "employmentType" TEXT NOT NULL,
    "agentId" TEXT,
    "salaryType" TEXT NOT NULL,
    "monthlySalary" REAL,
    "dailyRate" REAL,
    "commissionPct" REAL,
    "phone" TEXT,
    "joinDate" DATETIME NOT NULL,
    "shift" TEXT NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Worker_departmentId_fkey" FOREIGN KEY ("departmentId") REFERENCES "Department" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "Worker_positionId_fkey" FOREIGN KEY ("positionId") REFERENCES "Position" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "Worker_agentId_fkey" FOREIGN KEY ("agentId") REFERENCES "Agent" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
INSERT INTO "new_Worker" ("active", "agentId", "commissionPct", "createdAt", "dailyRate", "employmentType", "id", "monthlySalary", "name", "phone", "salaryType") SELECT "active", "agentId", "commissionPct", "createdAt", "dailyRate", "employmentType", "id", "monthlySalary", "name", "phone", "salaryType" FROM "Worker";
DROP TABLE "Worker";
ALTER TABLE "new_Worker" RENAME TO "Worker";
CREATE UNIQUE INDEX "Worker_employeeId_key" ON "Worker"("employeeId");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;

-- CreateIndex
CREATE UNIQUE INDEX "Department_name_key" ON "Department"("name");

-- CreateIndex
CREATE UNIQUE INDEX "Position_name_key" ON "Position"("name");

-- CreateIndex
CREATE UNIQUE INDEX "Retailer_name_key" ON "Retailer"("name");

-- CreateIndex
CREATE UNIQUE INDEX "RetailerBranch_retailerId_name_key" ON "RetailerBranch"("retailerId", "name");

-- CreateIndex
CREATE UNIQUE INDEX "DateVariety_name_key" ON "DateVariety"("name");
