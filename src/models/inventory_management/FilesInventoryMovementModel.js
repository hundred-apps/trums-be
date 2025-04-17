import { PrismaClient } from "@prisma/client";

const FilesInventoryMovement = new PrismaClient().files_inventory_movement;

export default FilesInventoryMovement;
