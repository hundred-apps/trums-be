import { PrismaClient } from "@prisma/client";

const CataloguesModel = new PrismaClient().catalogues;

export default CataloguesModel;
