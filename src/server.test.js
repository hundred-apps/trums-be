import request from "supertest";
import app from "./server";

describe("Catalogues API", () => {
  let catalogueId = 1;

  it("should create a catalogue with FormData", async () => {
    // Path file untuk pengujian
    //   const filePath = path.join(__dirname, "test-image.jpg");

    // Kirim permintaan POST dengan FormData
    const response = await request(app)
      .post("/api/catalogues-create")
      .set("Content-Type", "multipart/form-data")
      .field("unique_id", catalogueId)
      .field("name", "Catalogue 1");

    // Assert bahwa respons sesuai ekspektasi
    expect(response.statusCode).toBe(201); // Misalnya 201 untuk created
    expect(response.body).toHaveProperty("message", "berhasil");
    expect(response.body).toHaveProperty("data");
  });

  it("should create a catalogue with FormData", async () => {
    // Path file untuk pengujian
    //   const filePath = path.join(__dirname, "test-image.jpg");

    // Kirim permintaan POST dengan FormData
    const response = await request(app)
      .post("/api/catalogues-create")
      .set("Content-Type", "multipart/form-data")
      .field("unique_id", catalogueId)
      .field("name", "Catalogue 2");

    // Assert bahwa respons sesuai ekspektasi
    expect(response.statusCode).toBe(201); // Misalnya 201 untuk created
    expect(response.body).toHaveProperty("message", "berhasil");
    expect(response.body).toHaveProperty("data");
  });

  it("should fetch all catalogues", async () => {
    const res = await request(app).get("/api/catalogues-read");

    expect(res.statusCode).toBe(200);
    // expect(res.body.length).toBeGreaterThan(0);
    // expect(res.body[0]).toHaveProperty("name", "Catalogue 1");
  });

  it("should delete multiple catalogues", async () => {
    const data = ["1", "2", "3"];
    const res = await request(app).delete("/api/catalogues-delete").send(data); // Kirim array dalam body request

    expect(res.statusCode).toBe(200);
  });

  it("should return 404 for deleted catalogue", async () => {
    const res = await request(app).delete(`/api/catalogues-delete/${catalogueId}`);
    expect(res.statusCode).toBe(404);
  });
});

describe("People API", () => {
  let gid = 110391210;
  let name = "People 2";

  it("should create a catalogue with FormData", async () => {
    // Path file untuk pengujian
    //   const filePath = path.join(__dirname, "test-image.jpg");

    // Kirim permintaan POST dengan FormData
    const response = await request(app)
      .post("/api/people-create")
      .set("Content-Type", "multipart/form-data")
      .field("gid", gid)
      .field("name", "People 1");

    // Assert bahwa respons sesuai ekspektasi
    expect(response.statusCode).toBe(201); // Misalnya 201 untuk created
    expect(response.body).toHaveProperty("message", "berhasil");
    expect(response.body).toHaveProperty("data");
  });

  it("should update a catalogue with FormData", async () => {
    // Path file untuk pengujian
    //   const filePath = path.join(__dirname, "test-image.jpg");

    // Kirim permintaan POST dengan FormData
    const response = await request(app)
      .post("/api/people-create")
      .set("Content-Type", "multipart/form-data")
      .field("gid", gid)
      .field("name", name);

    // Assert bahwa respons sesuai ekspektasi
    expect(response.statusCode).toBe(201); // Misalnya 201 untuk created
    expect(response.body).toHaveProperty("message", "berhasil");
    expect(response.body).toHaveProperty("data");
  });

  it("should fetch all People", async () => {
    const res = await request(app).get("/api/people-read");

    expect(res.statusCode).toBe(200);
    // expect(res.body.length).toBeGreaterThan(0);
    // expect(res.body[0]).toHaveProperty("name", "Catalogue 1");
  });

  it("should fetch People 2", async () => {
    const res = await request(app).get(`/api/people-read/${gid}`);

    expect(res.statusCode).toBe(200);

    expect(res.body.data).toHaveProperty("name", name);
  });

  it("should delete a People", async () => {
    const res = await request(app).delete(`/api/people-delete/${gid}`);
    expect(res.statusCode).toBe(200);
  });

  it("should return 404 for fetch People 2", async () => {
    const res = await request(app).get(`/api/people-read/${gid}`);
    expect(res.statusCode).toBe(404);
  });
});

describe("Maintenances API", () => {
  let unique_id = "132c61cccaa8bb74b5ff62";
  let start_date = 12345;

  it("should create a maintenances", async () => {
    const res = await request(app).post("/api/maintenances-create").send({ unique_id, start_date });
    expect(res.statusCode).toBe(201);
    expect(res.body).toHaveProperty("message", "berhasil");
    expect(res.body).toHaveProperty("data");
  });

  it("should update a maintenances", async () => {
    const res = await request(app).post("/api/maintenances-create").send({ unique_id, end_date: 9123422 });
    expect(res.statusCode).toBe(201);
    expect(res.body).toHaveProperty("message", "berhasil");
    expect(res.body).toHaveProperty("data");
  });

  it("should fetch all maintenances", async () => {
    const res = await request(app).get("/api/maintenances-read");

    expect(res.statusCode).toBe(200);
  });

  it("should fetch maintenances", async () => {
    const res = await request(app).get(`/api/maintenances-read/${unique_id}`);

    expect(res.statusCode).toBe(200);

    expect(res.body.data).toHaveProperty("end_date", 9123422);
  });

  it("should delete a maintenances", async () => {
    const res = await request(app).delete(`/api/maintenances-delete/${unique_id}`);
    expect(res.statusCode).toBe(200);
  });

  it("should return 404 for fetch maintenances", async () => {
    const res = await request(app).get(`/api/maintenances-read/${unique_id}`);
    expect(res.statusCode).toBe(404);
  });
});

describe("Inventories API", () => {
  let unique_id = "132c61cccaa8bb74b5ff62";
  let sn = "12345";

  it("should create a inventories", async () => {
    const res = await request(app).post("/api/inventories-create").send({ unique_id, sn });
    expect(res.statusCode).toBe(201);
    expect(res.body).toHaveProperty("message", "berhasil");
    expect(res.body).toHaveProperty("data");
  });

  it("should update a inventories", async () => {
    const res = await request(app).post("/api/inventories-create").send({ unique_id, sn: "09123422" });
    expect(res.statusCode).toBe(201);
    expect(res.body).toHaveProperty("message", "berhasil");
    expect(res.body).toHaveProperty("data");
  });

  it("should fetch all inventories", async () => {
    const res = await request(app).get("/api/inventories-read");

    expect(res.statusCode).toBe(200);
  });

  it("should fetch inventories", async () => {
    const res = await request(app).get(`/api/inventories-read/${unique_id}`);

    expect(res.statusCode).toBe(200);

    expect(res.body.data).toHaveProperty("sn", "09123422");
  });

  it("should delete a inventories", async () => {
    const res = await request(app).delete(`/api/inventories-delete/${unique_id}`);
    expect(res.statusCode).toBe(200);
  });

  it("should return 404 for fetch inventories", async () => {
    const res = await request(app).get(`/api/inventories-read/${unique_id}`);
    expect(res.statusCode).toBe(404);
  });
});

describe("inquiry API", () => {
  let unique_id = "132c61cccaa8bb74b5ff62";
  let priority = "low";

  it("should create a inquiry", async () => {
    const res = await request(app).post("/api/inquiries-create").send({ unique_id, priority });
    expect(res.statusCode).toBe(201);
    expect(res.body).toHaveProperty("message", "berhasil");
    expect(res.body).toHaveProperty("data");
  });

  it("should update a inquiry", async () => {
    const res = await request(app).post("/api/inquiries-create").send({ unique_id, priority: "high" });
    expect(res.statusCode).toBe(201);
    expect(res.body).toHaveProperty("message", "berhasil");
    expect(res.body).toHaveProperty("data");
  });

  it("should fetch all inquiry", async () => {
    const res = await request(app).get("/api/inquiries-read");

    expect(res.statusCode).toBe(200);
  });

  it("should fetch inquiry", async () => {
    const res = await request(app).get(`/api/inquiries-read/${unique_id}`);

    expect(res.statusCode).toBe(200);

    expect(res.body.data).toHaveProperty("priority", "high");
  });

  it("should delete a inquiry", async () => {
    const res = await request(app).delete(`/api/inquiries-delete/${unique_id}`);
    expect(res.statusCode).toBe(200);
  });

  it("should return 404 for fetch inquiry", async () => {
    const res = await request(app).get(`/api/inquiries-read/${unique_id}`);
    expect(res.statusCode).toBe(404);
  });
});

describe("Purchase Order API", () => {
  let unique_id = "132c61cccaa8bb74b5ff62";
  let total_price = 4000;

  it("should create a purchase order", async () => {
    const res = await request(app).post("/api/purchase-order-create").send({ unique_id, total_price });
    expect(res.statusCode).toBe(201);
    expect(res.body).toHaveProperty("message", "berhasil");
    expect(res.body).toHaveProperty("data");
  });

  it("should update a purchase order", async () => {
    const res = await request(app).post("/api/purchase-order-create").send({ unique_id, total_price: 5000 });
    expect(res.statusCode).toBe(201);
    expect(res.body).toHaveProperty("message", "berhasil");
    expect(res.body).toHaveProperty("data");
  });

  it("should fetch all purchase order", async () => {
    const res = await request(app).get("/api/purchase-order-read");

    expect(res.statusCode).toBe(200);
  });

  it("should fetch purchase order", async () => {
    const res = await request(app).get(`/api/purchase-order-read/${unique_id}`);

    expect(res.statusCode).toBe(200);

    expect(res.body.data).toHaveProperty("total_price", 5000);
  });

  it("should delete a purchase order", async () => {
    const res = await request(app).delete(`/api/purchase-order-delete/${unique_id}`);
    expect(res.statusCode).toBe(200);
  });

  it("should return 404 for fetch purchase order", async () => {
    const res = await request(app).get(`/api/purchase-order-read/${unique_id}`);
    expect(res.statusCode).toBe(404);
  });
});

describe("Purchase request API", () => {
  let unique_id = "132c61cccaa8bb74b5ff62";
  let order_deadline = 124321;

  it("should create a purchase request", async () => {
    const res = await request(app).post("/api/purchase-request-create").send({ unique_id, order_deadline });
    expect(res.statusCode).toBe(201);
    expect(res.body).toHaveProperty("message", "berhasil");
    expect(res.body).toHaveProperty("data");
  });

  it("should update a purchase request", async () => {
    const res = await request(app).post("/api/purchase-request-create").send({ unique_id, order_deadline: 125492 });
    expect(res.statusCode).toBe(201);
    expect(res.body).toHaveProperty("message", "berhasil");
    expect(res.body).toHaveProperty("data");
  });

  it("should fetch all purchase request", async () => {
    const res = await request(app).get("/api/purchase-request-read");

    expect(res.statusCode).toBe(200);
  });

  it("should fetch purchase request", async () => {
    const res = await request(app).get(`/api/purchase-request-read/${unique_id}`);

    expect(res.statusCode).toBe(200);

    expect(res.body.data).toHaveProperty("order_deadline", 125492);
  });

  it("should delete a purchase request", async () => {
    const res = await request(app).delete(`/api/purchase-request-delete/${unique_id}`);
    expect(res.statusCode).toBe(200);
  });

  it("should return 404 for fetch purchase request", async () => {
    const res = await request(app).get(`/api/purchase-request-read/${unique_id}`);
    expect(res.statusCode).toBe(404);
  });
});
