import request from "supertest";
import { app, server } from "./server";
import LoadEnv from "./libs/LoadEnv";

LoadEnv();

let gid = 110391210;
let name = "People For Unit Testing";
let uid = "testing";
let ucode = "fortesting";
let jwtToken = "";
let start_date_maintenance = 12345;
const date = Math.floor(Date.now() / 1000);

describe("Create API", () => {
  it("people", async () => {
    const response = await request(app)
      .post("/api/people-create")
      .set("Content-Type", "multipart/form-data")
      .field("unique_id", uid)
      .field("gid", gid)
      .field("name", name);

    if (response.statusCode !== 201) {
      throw new Error(`Gagal memebuat katalog: ${response.body || "Unknown error"}`);
    }

    expect(response.statusCode).toBe(201);
    expect(response.body).toHaveProperty("message", "berhasil");
    expect(response.body).toHaveProperty("data");
    expect(response.body).toHaveProperty("token");

    jwtToken = `Bearer ${response.body.token}`;
  });

  it("catalogue", async () => {
    const response = await request(app)
      .post("/api/catalogues-create")
      .set("Content-Type", "multipart/form-data")
      .set("Authorization", jwtToken)
      .field("unique_id", uid)
      .field("name", "Catalogue For Unit Testing 1");

    if (response.statusCode !== 201) {
      throw new Error(`Gagal memebuat katalog: ${response.body || "Unknown error"}`);
    }

    expect(response.statusCode).toBe(201);
  });

  it("create units", async () => {
    const response = await request(app).post("/api/unit-create").set("Authorization", jwtToken).send({
      unique_id: uid,
      name: "set",
    });

    if (response.statusCode !== 201) {
      throw new Error(`Gagal membuat units: ${JSON.stringify(response.body) || "Unknown error"}`);
    }

    expect(response.statusCode).toBe(201);
    expect(response.body).toHaveProperty("message", "berhasil");
  });

  // INVENTORY
  it("inventory", async () => {
    const response = await request(app)
      .post("/api/inventories-create")
      .set("Authorization", jwtToken)
      .send({ unique_id: uid, unique_code: ucode, unit_id: "d1b918fadb193164748ff95440ec9173", unit_name: "set" });

    if (response.statusCode !== 201) {
      throw new Error(`Gagal memebuat inventori: ${response.body || "Unknown error"}`);
    }

    expect(response.statusCode).toBe(201);
  });

  it("inquiry", async () => {
    const response = await request(app)
      .post("/api/inquiries-create")
      .set("Authorization", jwtToken)
      .send({ unique_id: uid, unique_code: ucode });

    if (response.statusCode !== 201) {
      throw new Error(`Gagal memebuat inventori: ${response.body || "Unknown error"}`);
    }

    expect(response.statusCode).toBe(201);
  });

  it("inventory movement", async () => {
    const response = await request(app)
      .post("/api/inventory-movement-create")
      .set("Authorization", jwtToken)
      .set("Content-Type", "multipart/form-data")
      .field("unique_id", uid) // enum type_movement
      .field("type", "in") // enum type_movement
      .field("reference", "inquiry") // enum reference_inventory_movement
      .field("reference_id", uid)
      .field("reference_from", "catalogue") // enum reference_to_inventory_movement
      .field("from", uid)
      .field("from_name", "from tesst")
      .field("from_version", 1)
      .field("reference_to", "contact") // enum reference_to_inventory_movement
      .field("to", uid)
      .field("to_name", "contact dummy")
      .field("to_version", 1)
      .field("status", "draft")
      .field("schedule_date", Math.floor(Date.now() / 1000)) // unix timestamp
      .field("source_document", "PO-2025-001")
      .field("note", "Pengiriman barang dari pusat ke cabang")
      .field("movement_item[0][unique_id]", uid)
      .field("movement_item[0][inventory_id]", uid)
      .field("movement_item[0][quantity]", 10)
      .field("movement_item[0][cost]", 15000)
      .field("movement_item[0][selling_price]", 20000)
      .field("movement_item[0][sn]", "SN-123456");

    if (response.statusCode !== 201) {
      throw new Error(`Gagal membuat inventory movement: ${JSON.stringify(response.body) || "Unknown error"}`);
    }

    expect(response.statusCode).toBe(201);
    expect(response.body).toHaveProperty("message", "berhasil");
  });

  it("stock opname dan stock opname item", async () => {
    const response = await request(app)
      .post("/api/stok-opname-create")
      .set("Authorization", jwtToken)
      .send({
        unique_id: uid,
        unique_code: ucode,
        date: Math.floor(Date.now() / 1000),
        location_id: uid,
        status: "progress",
        note: "Stock opname awal tahun",
        stok_opname_item: [
          {
            unique_id: uid,
            inventory_id: uid,
            stok_in: 10,
            stok_out: 10,
            real_stok: 10,
            sistem_stok: 10,
            difference: 0,
          },
        ],
      });

    if (response.statusCode !== 201) {
      throw new Error(`Gagal membuat stock opname: ${JSON.stringify(response.body) || "Unknown error"}`);
    }

    expect(response.statusCode).toBe(201);
    expect(response.body).toHaveProperty("message", "berhasil");
  });
  // INVENTORY END

  // MAINTENANCE
  it("inspection & inspection item", async () => {
    const response = await request(app)
      .post("/api/inspection-create")
      .set("Authorization", jwtToken)
      .send({
        unique_id: uid,
        inspection_name: "perawatan",
        inspection_date: date,
        condition: "cool",
        status: "repair",
        inspection_item: [
          {
            inventory_id: uid,
            pic_id: uid,
            condition: "progress",
          },
        ],
      });

    if (response.statusCode !== 201) {
      throw new Error(`Gagal memebuat maintenances: ${response.body || "Unknown error"}`);
    }

    expect(response.statusCode).toBe(201);
  });

  it("create maintenance with items & jobs", async () => {
    const response = await request(app)
      .post("/api/maintenances-create")
      .set("Authorization", jwtToken)
      .send({
        unique_id: uid,
        // inspection_item_id: "1",
        location_id: uid,
        inventory_id: uid,
        maintenance_date: 1652049004,
        // team_id: 0,
        responsible_id: "3333",
        // duration: "",
        start_date: 1752049004,
        end_date: 1752049004,
        is_repeate: false,
        repeate_unit: "",
        repeate_value: 0,
        priority: "medium",
        status: "draft",
        type: "progress",
        note: "test",
        maintenance_items: [
          {
            unique_id: uid,
            inventory_id: uid,
            inventory_name: "Sentul",
            catalogue_id: "200",
            catalogue_name: "kapal selam",
            catalogue_version: 0,
            quantity: 1,
            unit_id: uid,
            // unit_name: "",
            // unit_version: "",
            status: "request",
          },
        ],
        maintenance_jobs: [
          {
            unique_id: uid,
            name: "jobs 1",
            status: "",
            pic_id: uid,
            is_team: false,
            // team_id: "dfdeae5e46ad5c9938a7dbdab69f7cb7",
          },
        ],
      });

    if (response.statusCode !== 201) {
      throw new Error(`Gagal membuat maintenance: ${JSON.stringify(response.body) || "Unknown error"}`);
    }

    expect(response.statusCode).toBe(201);
    expect(response.body).toHaveProperty("message", "berhasil");
  });

  it("create maintenance team & member", async () => {
    const response = await request(app)
      .post("/api/maintenances-team-create")
      .set("Authorization", jwtToken)
      .send({
        unique_id: `team_${Date.now()}`, // biar unik setiap test
        name: "Tim Perawatan Mesin",
        note: "Bertugas merawat dan memperbaiki peralatan",
        member: [
          {
            pic_id: uid,
          },
        ],
      });

    if (response.statusCode !== 201) {
      throw new Error(`Gagal membuat maintenance team: ${JSON.stringify(response.body) || "Unknown error"}`);
    }

    expect(response.statusCode).toBe(201);
    expect(response.body).toHaveProperty("message", "berhasil");
  });

  // MAINTENANCE END

  // finance
  it("accounts", async () => {
    const response = await request(app)
      .post("/api/account-create")
      .set("Authorization", jwtToken)
      .send({ unique_id: "test account", code: "1314", name: "test account", type: "asset" });

    if (response.statusCode !== 201) {
      throw new Error(`Gagal membuat account: ${JSON.stringify(response.body) || "Unknown error"}`);
    }

    expect(response.statusCode).toBe(201);
    expect(response.body).toHaveProperty("message", "berhasil");
  });

  it("invoice dengan invoice_items", async () => {
    const response = await request(app)
      .post("/api/invoice-create")
      .set("Content-Type", "multipart/form-data")
      .set("Authorization", jwtToken)
      .field("unique_id", "invoice 1")
      .field("customer_id", "1")
      .field("total_amount", "250000")
      .field("account_bank_name", "test bank")
      .field("account_bank_number", "1213456789")
      .field("notes", "dummy notes")
      .field("invoice_items[0][unique_id]", "invoice item 1")
      .field("invoice_items[0][item_id]", uid)
      .field("invoice_items[0][quantity]", "10")
      .field("invoice_items[0][price]", "1000")
      .field("invoice_items[0][total_amount]", "10000");

    if (response.statusCode !== 201) {
      throw new Error(`Gagal membuat invoice: ${JSON.stringify(response.body) || "Unknown error"}`);
    }

    expect(response.statusCode).toBe(201);
    expect(response.body).toHaveProperty("message", "berhasil");
  });

  it("invoice tax", async () => {
    const response = await request(app).post("/api/invoice-tax-create").set("Authorization", jwtToken).send({
      unique_id: `dummy_tax_1`,
      tax_name: "PPN 11%",
      tax_value: 11,
      tax_amount: 11000,
      include: true,
    });

    if (response.statusCode !== 201) {
      throw new Error(`Gagal membuat tax: ${JSON.stringify(response.body) || "Unknown error"}`);
    }

    expect(response.statusCode).toBe(201);
    expect(response.body).toHaveProperty("message", "berhasil");
  });

  it("bill dengan bill_items", async () => {
    const response = await request(app)
      .post("/api/bills-create")
      .set("Content-Type", "multipart/form-data")
      .set("Authorization", jwtToken)
      .field("unique_id", "bill 1")
      .field("to", "jhon")
      .field("account_bank_name", "test bank")
      .field("account_bank_number", "1213456789")
      .field("bill_items[0][unique_id]", "bill item test")
      .field("bill_items[0][item_id]", "1")
      .field("bill_items[0][quantity]", "10")
      .field("bill_items[0][unit_price]", "1000")
      .field("bill_items[0][amount]", "10000");

    if (response.statusCode !== 201) {
      throw new Error(`Gagal membuat bill: ${JSON.stringify(response.body) || "Unknown error"}`);
    }

    expect(response.statusCode).toBe(201);
    expect(response.body).toHaveProperty("message", "berhasil");
  });

  it("transaction and transaction item", async () => {
    const response = await request(app)
      .post("/api/transaction-create")
      .set("Authorization", jwtToken)
      .set("Content-Type", "multipart/form-data")
      // transaction fields
      .field("unique_id", "dummy transaction")
      .field("type", "income")
      .field("description", "dummy")
      .field("recipient_bank", uid)
      .field("amount", 1000)
      .field("account_id", uid)
      // transaction_items[0]
      .field("transaction_items[0][unique_id]", uid)
      .field("transaction_items[0][quantity]", 20)
      .field("transaction_items[0][price_per_unit]", 0)
      .field("transaction_items[0][amount]", 0);

    if (response.statusCode !== 201) {
      throw new Error(`Gagal membuat transaction: ${JSON.stringify(response.body) || "Unknown error"}`);
    }

    expect(response.statusCode).toBe(201);
    expect(response.body).toHaveProperty("message", "berhasil");
  });

  it("payment", async () => {
    const response = await request(app).post("/api/payment-create").set("Authorization", jwtToken).send({
      unique_id: "dummy transaction",
      reference: "invoice",
      reference_id: "dummy invoice 1",
      payment_method: "bank",
      account_bank_name: "dummy bank",
      account_bank_number: "1213456789",
      amount: 1000,
      memo: "test payment",
    });

    if (response.statusCode !== 201) {
      throw new Error(`Gagal membuat transaction: ${JSON.stringify(response.body) || "Unknown error"}`);
    }

    expect(response.statusCode).toBe(201);
    expect(response.body).toHaveProperty("message", "berhasil");
  });

  it("budget", async () => {
    const response = await request(app).post("/api/budgets-create").set("Authorization", jwtToken).send({
      unique_id: "dummy_budget_1",
      unique_code: "BUDGET-001",
      budget_name: "Marketing Q1",
      periode: "monthly",
      budget: 5000000,
      description: "Budget untuk campaign Q1 2025",
    });

    if (response.statusCode !== 201) {
      throw new Error(`Gagal membuat budget: ${JSON.stringify(response.body) || "Unknown error"}`);
    }

    expect(response.statusCode).toBe(201);
    expect(response.body).toHaveProperty("message", "berhasil");
  });
  // finance end
});

// describe("Delete API", () => {
//   it("catalogue", async () => {
//     const deleteCatalogueResponse = await request(app)
//       .post("/api/catalogues-delete")
//       .set("Authorization", jwtToken)
//       .send([uid])
//       .set("Content-Type", "application/json");

//     if (deleteCatalogueResponse.statusCode !== 200) {
//       throw new Error(`Gagal menghapus katalog: ${deleteCatalogueResponse.body || "Unknown error"}`);
//     }
//   });

//   it("inventory", async () => {
//     const deleteCatalogueResponse = await request(app)
//       .post("/api/inventories-delete")
//       .set("Authorization", jwtToken)
//       .send([uid])
//       .set("Content-Type", "application/json");

//     if (deleteCatalogueResponse.statusCode !== 200) {
//       throw new Error(`Gagal menghapus katalog: ${deleteCatalogueResponse.body || "Unknown error"}`);
//     }
//   });

//   it("inquiry", async () => {
//     const response = await request(app)
//       .post("/api/inquiries-delete")
//       .set("Authorization", jwtToken)
//       .send([uid])
//       .set("Content-Type", "application/json");

//     if (response.statusCode !== 200) {
//       throw new Error(`Gagal delete inquiry: ${response.body.error || "Unknown error"}`);
//     }

//     expect(response.statusCode).toBe(200);
//   });

//   it("maintenance", async () => {
//     const deleteCatalogueResponse = await request(app)
//       .post("/api/maintenances-delete")
//       .set("Authorization", jwtToken)
//       .send([uid])
//       .set("Content-Type", "application/json");

//     if (deleteCatalogueResponse.statusCode !== 200) {
//       throw new Error(`Gagal menghapus katalog: ${deleteCatalogueResponse.body || "Unknown error"}`);
//     }
//   });

//   it("inspection", async () => {
//     const deleteCatalogueResponse = await request(app)
//       .post("/api/inspection-delete")
//       .set("Authorization", jwtToken)
//       .send([uid])
//       .set("Content-Type", "application/json");

//     if (deleteCatalogueResponse.statusCode !== 200) {
//       throw new Error(`Gagal menghapus inspection: ${deleteCatalogueResponse.body || "Unknown error"}`);
//     }
//   });

//   // it("people", async () => {
//   //   const deleteCatalogueResponse = await request(app)
//   //     .post("/api/people-delete")
//   //     .set("Authorization", jwtToken)
//   //     .send([uid])
//   //     .set("Content-Type", "application/json");

//   //   if (deleteCatalogueResponse.statusCode !== 200) {
//   //     throw new Error(`Gagal menghapus katalog: ${deleteCatalogueResponse.body || "Unknown error"}`);
//   //   }
//   // });
// });

afterAll((done) => {
  server.close(() => done()); // Tutup server setelah semua test selesai
});
