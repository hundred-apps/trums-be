const { PrismaClient } = require("@prisma/client");

const prisma = new PrismaClient();

async function SeedCatalogue() {
  await prisma.catalogues.create({
    data: {
      unique_id: "Seeder-001",
      unique_code: `CATALOGUE-001`,
      name: "Seeder Catalogue",
      // brand_id: "BRAND-003",
      year: "2024",
      sn: `SN-001`,
      description: "dummy data",
      berat: 3.2,
      length: 30.5,
      width: 1.5,
      height: 23.5,
      is_asset: true,
      type: "item",
      version: 1,
      created_at: Math.floor(Date.now() / 1000),
      created_by: "testing",
      updated_at: Math.floor(Date.now() / 1000),
    },
  });
}

async function main() {
  try {
    console.log("Starting seeding...");

    await SeedCatalogue();
  } catch (error) {
    console.error("Error during seeding:", error);
  }
}

main();
