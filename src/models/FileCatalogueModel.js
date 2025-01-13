import { PrismaClient } from "@prisma/client";

const FileCatalogueModel = new PrismaClient().file_catalogues;

export default FileCatalogueModel;
