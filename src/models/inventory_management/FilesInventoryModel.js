import { PrismaClient } from "@prisma/client";

const FilesInventoryModel = new PrismaClient().file_inventories;

export default FilesInventoryModel;
