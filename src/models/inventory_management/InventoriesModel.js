import { PrismaClient } from "@prisma/client";

const InventoriesModel = new PrismaClient().inventories;

export default InventoriesModel;
