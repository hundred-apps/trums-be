import { PrismaClient } from "@prisma/client";

const InventoryMovementPicModel = new PrismaClient().inventory_movement_pic;

export default InventoryMovementPicModel;
