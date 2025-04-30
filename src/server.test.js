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

  it("maintenances", async () => {
    const response = await request(app)
      .post("/api/maintenances-create")
      .set("Authorization", jwtToken)
      .send({ unique_id: uid, start_date: start_date_maintenance });

    if (response.statusCode !== 201) {
      throw new Error(`Gagal memebuat maintenances: ${response.body || "Unknown error"}`);
    }

    expect(response.statusCode).toBe(201);
  });

  it("inspection", async () => {
    const response = await request(app)
      .post("/api/inspection-create")
      .set("Authorization", jwtToken)
      .send({ unique_id: uid, unique_code: ucode });

    if (response.statusCode !== 201) {
      throw new Error(`Gagal memebuat maintenances: ${response.body || "Unknown error"}`);
    }

    expect(response.statusCode).toBe(201);
  });
});

describe("Delete API", () => {
  it("catalogue", async () => {
    const deleteCatalogueResponse = await request(app)
      .post("/api/catalogues-delete")
      .set("Authorization", jwtToken)
      .send([uid])
      .set("Content-Type", "application/json");

    if (deleteCatalogueResponse.statusCode !== 200) {
      throw new Error(`Gagal menghapus katalog: ${deleteCatalogueResponse.body || "Unknown error"}`);
    }
  });

  it("inventory", async () => {
    const deleteCatalogueResponse = await request(app)
      .post("/api/inventories-delete")
      .set("Authorization", jwtToken)
      .send([uid])
      .set("Content-Type", "application/json");

    if (deleteCatalogueResponse.statusCode !== 200) {
      throw new Error(`Gagal menghapus katalog: ${deleteCatalogueResponse.body || "Unknown error"}`);
    }
  });

  it("inquiry", async () => {
    const response = await request(app)
      .post("/api/inquiries-delete")
      .set("Authorization", jwtToken)
      .send([uid])
      .set("Content-Type", "application/json");

    if (response.statusCode !== 200) {
      throw new Error(`Gagal delete inquiry: ${response.body.error || "Unknown error"}`);
    }

    expect(response.statusCode).toBe(200);
  });

  it("maintenance", async () => {
    const deleteCatalogueResponse = await request(app)
      .post("/api/maintenances-delete")
      .set("Authorization", jwtToken)
      .send([uid])
      .set("Content-Type", "application/json");

    if (deleteCatalogueResponse.statusCode !== 200) {
      throw new Error(`Gagal menghapus katalog: ${deleteCatalogueResponse.body || "Unknown error"}`);
    }
  });

  it("inspection", async () => {
    const deleteCatalogueResponse = await request(app)
      .post("/api/inspection-delete")
      .set("Authorization", jwtToken)
      .send([uid])
      .set("Content-Type", "application/json");

    if (deleteCatalogueResponse.statusCode !== 200) {
      throw new Error(`Gagal menghapus inspection: ${deleteCatalogueResponse.body || "Unknown error"}`);
    }
  });

  // it("people", async () => {
  //   const deleteCatalogueResponse = await request(app)
  //     .post("/api/people-delete")
  //     .set("Authorization", jwtToken)
  //     .send([uid])
  //     .set("Content-Type", "application/json");

  //   if (deleteCatalogueResponse.statusCode !== 200) {
  //     throw new Error(`Gagal menghapus katalog: ${deleteCatalogueResponse.body || "Unknown error"}`);
  //   }
  // });
});

afterAll((done) => {
  server.close(() => done()); // Tutup server setelah semua test selesai
});
