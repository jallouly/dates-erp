-- CreateTable
CREATE TABLE "SortingEntryWorker" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "sortingEntryId" TEXT NOT NULL,
    "workerId" TEXT NOT NULL,
    "cartons" REAL NOT NULL,
    CONSTRAINT "SortingEntryWorker_sortingEntryId_fkey" FOREIGN KEY ("sortingEntryId") REFERENCES "SortingEntry" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "SortingEntryWorker_workerId_fkey" FOREIGN KEY ("workerId") REFERENCES "Worker" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
