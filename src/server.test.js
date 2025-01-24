import request from "supertest";
import app from "./server";

describe("Catalogues API", () => {
  let catalogueId = 1;

  //   it("should create a new catalogue", async () => {
  //     const res = await request(app).post("/api/catalogues-create").send({ name: "Catalogue 1" });
  //     expect(res.statusCode).toBe(201);
  //     expect(res.body).toHaveProperty("name", "Catalogue 1");
  //     catalogueId = res.body.id;
  //   });

  describe("Catalogues API", () => {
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
  });

  describe("Catalogues API", () => {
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
  });

  it("should fetch all catalogues", async () => {
    const res = await request(app).get("/api/catalogues-read");

    expect(res.statusCode).toBe(200);
    // expect(res.body.length).toBeGreaterThan(0);
    // expect(res.body[0]).toHaveProperty("name", "Catalogue 1");
  });

  it("should delete a catalogue", async () => {
    const res = await request(app).delete(`/api/catalogues-delete/${catalogueId}`);
    expect(res.statusCode).toBe(200);
  });

  it("should return 404 for deleted catalogue", async () => {
    const res = await request(app).delete(`/api/catalogues-delete/${catalogueId}`);
    expect(res.statusCode).toBe(404);
  });
});
