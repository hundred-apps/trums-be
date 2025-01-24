import { PrismaClient } from "@prisma/client";

const FilesModel = new PrismaClient().files;

export default FilesModel;
