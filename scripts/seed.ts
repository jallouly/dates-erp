import { randomBytes } from "node:crypto";
import { db } from "../src/lib/db";
import { hashPassword } from "../src/lib/password";
import { nextEmployeeId } from "../src/lib/workerId";

// Seeds the system. By default it also loads a demo dataset so a new install
// is immediately explorable; pass --minimal for just the Super office account,
// one location and the settings row.
//
//   npm run db:seed              -> base + demo data
//   npm run db:seed -- --minimal -> base only

const MINIMAL = process.argv.includes("--minimal");

const SUPER_USERNAME = process.env.SEED_SUPER_USERNAME ?? "super";
// No hard-coded default passwords: if none are given, generate strong random
// ones (meeting the app's policy) and print them once at the end of the seed.
const randomPassword = () => `Aa1-${randomBytes(12).toString("base64url")}`;
const SUPER_PASSWORD = process.env.SEED_SUPER_PASSWORD ?? randomPassword();
const DEMO_PASSWORD = process.env.SEED_DEMO_PASSWORD ?? randomPassword();

// One login per role, so the client can see how the system changes shape for
// each department.
const DEMO_USERS: { username: string; role: string }[] = [
  { username: "office", role: "OFFICE" },
  { username: "hr", role: "HR" },
  { username: "sales", role: "SALES" },
  { username: "purchasing", role: "PURCHASING" },
  { username: "sorting", role: "SORTING" },
  { username: "packing", role: "PACKING" },
  { username: "logistics", role: "LOGISTICS" },
];

async function seedBase() {
  await db.settings.upsert({
    where: { id: 1 },
    update: {},
    create: {
      id: 1,
      overtimeRate: 3,
      absenceDeduction: 25,
      defaultDailyRate: 30,
      packingWasteThresholdKg: 10,
      expiryWarningDays: 60,
      // The seed supplier below is hardcoded to SUP0001 (not generated via
      // nextSequentialId), so this starts the counter one past it.
      supplierSeq: 2,
    },
  });

  const headquarters = await db.location.upsert({
    where: { id: "headquarters" },
    update: {},
    create: { id: "headquarters", name: "Headquarters", type: "HEADQUARTERS", address: null },
  });

  const passwordHash = await hashPassword(SUPER_PASSWORD);
  await db.user.upsert({
    where: { username: SUPER_USERNAME },
    update: {},
    create: { username: SUPER_USERNAME, passwordHash, role: "SUPER" },
  });

  // Departments mirror the operational sections so attendance/stock scoping
  // can match a worker's department to their section. Super manages this
  // list going forward (catalog UI lands in a later phase).
  for (const name of ["Sales", "Purchasing", "Sorting", "Packing", "Logistics", "HR", "Office"]) {
    await db.department.upsert({ where: { name }, update: {}, create: { name } });
  }
  for (const name of ["Worker", "Supervisor", "Salesman", "Driver"]) {
    await db.position.upsert({ where: { name }, update: {}, create: { name } });
  }

  // "Sham" is the customer's named default agency (SHM-prefixed employee
  // ids); any other agency Super adds later picks its own 3-letter prefix.
  await db.agent.upsert({
    where: { codePrefix: "SHM" },
    update: {},
    create: { name: "Sham", codePrefix: "SHM" },
  });

  return headquarters;
}

async function seedDemo(headquartersId: string) {
  // --- extra location -------------------------------------------------
  const coldRoom = await db.location.upsert({
    where: { id: "cold-room-1" },
    update: {},
    create: { id: "cold-room-1", name: "Cold Room 1", type: "RENTED_COLD_ROOM", address: null },
  });

  // --- one account per role -------------------------------------------
  const demoHash = await hashPassword(DEMO_PASSWORD);
  for (const u of DEMO_USERS) {
    await db.user.upsert({
      where: { username: u.username },
      update: {},
      create: { username: u.username, passwordHash: demoHash, role: u.role },
    });
  }

  // --- catalog ---------------------------------------------------------
  const deglet = await db.rawType.upsert({
    where: { code: "DN" },
    update: {},
    create: { name: "Deglet Nour", code: "DN", minStock: 40 },
  });
  await db.rawType.upsert({
    where: { code: "ALG" },
    update: {},
    create: { name: "Alig", code: "ALG", minStock: 20 },
  });

  // v2: sorted types are grades under a Super-managed variety. Real
  // varieties/grades (Ajwa, Safawi, ...) get set up via Catalog once that
  // UI lands — this seed just needs one variety to hang demo grades off.
  const variety = await db.dateVariety.upsert({
    where: { name: "Standard" },
    update: {},
    create: { name: "Standard", code: "STD" },
  });
  await db.sortedType.upsert({
    where: { varietyId_grade: { varietyId: variety.id, grade: "A" } },
    update: {},
    create: {
      varietyId: variety.id,
      grade: "A",
      name: "Standard A",
      sellableBulk: true,
      minStock: 30,
    },
  });
  await db.sortedType.upsert({
    where: { varietyId_grade: { varietyId: variety.id, grade: "B" } },
    update: {},
    create: {
      varietyId: variety.id,
      grade: "B",
      name: "Standard B",
      sellableBulk: true,
      minStock: 20,
    },
  });

  const materialSpecs = [
    { id: "mat-master-carton", name: "Master Carton", minStock: 300 },
    { id: "mat-bottom", name: "Box Bottom", minStock: 2000 },
    { id: "mat-cover", name: "Box Cover", minStock: 2000 },
    { id: "mat-sticker", name: "Label Sticker", minStock: 4000 },
    { id: "mat-tray", name: "Food Tray", minStock: 2000 },
  ];
  const materials: Record<string, string> = {};
  for (const m of materialSpecs) {
    const rec = await db.material.upsert({
      where: { id: m.id },
      update: {},
      create: { id: m.id, name: m.name, unit: "piece", minStock: m.minStock },
    });
    materials[m.id] = rec.id;
  }

  // --- box size, product model + bill of materials -----------------------
  const boxSize500g = await db.boxSize.upsert({
    where: { name: "500g Box" },
    update: {},
    create: {
      name: "500g Box",
      boxesPerMasterCarton: 12,
      netWeightPerBoxKg: 0.5,
      shelfLifeMonths: 12,
    },
  });
  const model = await db.productModel.upsert({
    where: { sku: "SKU-500" },
    update: {},
    create: {
      sku: "SKU-500",
      name: "500g Consumer Box",
      boxSizeId: boxSize500g.id,
      minStockMasterCartons: 20,
    },
  });

  const bomLines = [
    { materialId: materials["mat-bottom"], quantity: 1, basis: "PER_BOX" },
    { materialId: materials["mat-cover"], quantity: 1, basis: "PER_BOX" },
    { materialId: materials["mat-sticker"], quantity: 2, basis: "PER_BOX" },
    { materialId: materials["mat-tray"], quantity: 1, basis: "PER_BOX" },
    { materialId: materials["mat-master-carton"], quantity: 1, basis: "PER_MASTER_CARTON" },
  ];
  if ((await db.bomLine.count({ where: { productModelId: model.id } })) === 0) {
    for (const line of bomLines) {
      await db.bomLine.create({ data: { productModelId: model.id, ...line } });
    }
  }

  // --- supplier ---------------------------------------------------------
  const supplier = await db.supplier.upsert({
    where: { id: "sup-farm-kebili" },
    update: {},
    create: {
      id: "sup-farm-kebili",
      supplierId: "SUP0001",
      name: "Kebili Date Farm",
      phone: "+216 75 000 000",
      category: "Dates",
    },
  });

  // --- a worker who is a salesman, plus his account ---------------------
  const salesDept = await db.department.findUniqueOrThrow({ where: { name: "Sales" } });
  const packingDept = await db.department.findUniqueOrThrow({ where: { name: "Packing" } });
  const salesmanPosition = await db.position.findUniqueOrThrow({ where: { name: "Salesman" } });
  const workerPosition = await db.position.findUniqueOrThrow({ where: { name: "Worker" } });

  let salesman = await db.worker.findUnique({ where: { id: "wrk-salesman" } });
  if (!salesman) {
    salesman = await db.$transaction(async (tx) => {
      const employeeId = await nextEmployeeId(tx, { employmentType: "PERMANENT" });
      return tx.worker.create({
        data: {
          id: "wrk-salesman",
          employeeId,
          name: "Sami Ben Ali",
          departmentId: salesDept.id,
          positionId: salesmanPosition.id,
          employmentType: "PERMANENT",
          salaryType: "MONTHLY",
          monthlySalary: 900,
          commissionPct: 2.5,
          phone: "+216 20 000 000",
          joinDate: new Date("2026-01-01"),
          shift: "DAY",
          active: true,
        },
      });
    });
  }
  await db.user.update({
    where: { username: "sales" },
    data: { workerId: salesman.id },
  }).catch(() => {/* already linked */});

  if (!(await db.worker.findUnique({ where: { id: "wrk-packer" } }))) {
    await db.$transaction(async (tx) => {
      const employeeId = await nextEmployeeId(tx, { employmentType: "PERMANENT" });
      return tx.worker.create({
        data: {
          id: "wrk-packer",
          employeeId,
          name: "Leila Trabelsi",
          departmentId: packingDept.id,
          positionId: workerPosition.id,
          employmentType: "PERMANENT",
          salaryType: "DAILY",
          dailyRate: 32,
          joinDate: new Date("2026-01-01"),
          shift: "DAY",
          active: true,
        },
      });
    });
  }

  const sortingDept = await db.department.findUniqueOrThrow({ where: { name: "Sorting" } });
  if (!(await db.worker.findUnique({ where: { id: "wrk-sorter" } }))) {
    await db.$transaction(async (tx) => {
      const employeeId = await nextEmployeeId(tx, { employmentType: "PERMANENT" });
      return tx.worker.create({
        data: {
          id: "wrk-sorter",
          employeeId,
          name: "Amina Gharbi",
          departmentId: sortingDept.id,
          positionId: workerPosition.id,
          employmentType: "PERMANENT",
          salaryType: "DAILY",
          dailyRate: 30,
          joinDate: new Date("2026-01-01"),
          shift: "DAY",
          active: true,
        },
      });
    });
  }

  // --- opening stock, created the same way the app creates it -----------
  // A raw purchase (batch + stock + ledger movement) and material receipts,
  // so the client can immediately run sorting -> packing -> sale -> delivery.
  const superUser = await db.user.findUniqueOrThrow({ where: { username: SUPER_USERNAME } });
  const existingPurchase = await db.purchase.findFirst();
  if (!existingPurchase) {
    const receiveDate = new Date();
    const code = `RAW-${receiveDate.toISOString().slice(0, 10).replace(/-/g, "")}-001`;
    const batch = await db.batch.create({
      data: {
        code,
        kind: "RAW",
        rawTypeId: deglet.id,
        locationId: headquartersId,
        supplierId: supplier.id,
        receiveDate,
      },
    });
    const purchase = await db.purchase.create({
      data: {
        supplierId: supplier.id,
        rawTypeId: deglet.id,
        cartons: 200,
        receiveDate,
        locationId: headquartersId,
        notes: "Opening demo stock",
        batchId: batch.id,
        createdByUserId: superUser.id,
      },
    });
    await db.stock.create({
      data: {
        itemKind: "RAW",
        rawTypeId: deglet.id,
        locationId: headquartersId,
        batchId: batch.id,
        onHand: 200,
      },
    });
    await db.stockMovement.create({
      data: {
        itemKind: "RAW",
        rawTypeId: deglet.id,
        locationId: headquartersId,
        batchId: batch.id,
        qtyDelta: 200,
        reason: "PURCHASE",
        sourceDocType: "Purchase",
        sourceDocId: purchase.id,
        createdByUserId: superUser.id,
        note: "Seeded opening stock",
      },
    });
  }

  const receiptQuantities: Record<string, number> = {
    "mat-master-carton": 1000,
    "mat-bottom": 12000,
    "mat-cover": 12000,
    "mat-sticker": 24000,
    "mat-tray": 12000,
  };
  for (const [matId, qty] of Object.entries(receiptQuantities)) {
    const already = await db.materialReceipt.findFirst({ where: { materialId: matId } });
    if (already) continue;
    const receipt = await db.materialReceipt.create({
      data: {
        materialId: matId,
        quantity: qty,
        supplierId: supplier.id,
        locationId: headquartersId,
        date: new Date(),
        createdByUserId: superUser.id,
      },
    });
    await db.stock.create({
      data: { itemKind: "PACKING_MATERIAL", materialId: matId, locationId: headquartersId, onHand: qty },
    });
    await db.stockMovement.create({
      data: {
        itemKind: "PACKING_MATERIAL",
        materialId: matId,
        locationId: headquartersId,
        qtyDelta: qty,
        reason: "MATERIAL_RECEIPT",
        sourceDocType: "MaterialReceipt",
        sourceDocId: receipt.id,
        createdByUserId: superUser.id,
      },
    });
  }

  return { coldRoom };
}

async function main() {
  const headquarters = await seedBase();

  console.log("Seed complete.");
  console.log("");
  console.log("  Super office login:");
  console.log(`    ${SUPER_USERNAME} / ${SUPER_PASSWORD}`);

  if (MINIMAL) {
    console.log("");
    console.log(`  Location: ${headquarters.name}`);
    console.log("  (minimal seed - no demo data)");
    return;
  }

  await seedDemo(headquarters.id);

  console.log("");
  console.log("  Demo logins (all use the same password):");
  for (const u of DEMO_USERS) {
    console.log(`    ${u.username.padEnd(11)} / ${DEMO_PASSWORD}   (${u.role})`);
  }
  console.log("");
  console.log("  Demo data loaded: 2 locations, 2 raw types, 2 sorted grades,");
  console.log("  5 packaging materials, 1 product model with BOM, 1 supplier,");
  console.log("  2 workers, 200 cartons of raw dates and packaging stock.");
}

main()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await db.$disconnect();
  });
