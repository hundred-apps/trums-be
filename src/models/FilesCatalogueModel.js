import { PrismaClient } from "@prisma/client";

const FilesCatalogueModel = new PrismaClient().file_catalogues;

export default FilesCatalogueModel;
