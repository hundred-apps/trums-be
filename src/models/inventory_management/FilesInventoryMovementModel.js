import { PrismaClient } from "@prisma/client";

const FilesInventoryMovementModel = new PrismaClient().files_inventory_movement;

export default FilesInventoryMovementModel;
