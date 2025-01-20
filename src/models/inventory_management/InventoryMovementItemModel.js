import { PrismaClient } from "@prisma/client";

const InventoriyMovementItemModel = new PrismaClient().inventory_movement_item;

export default InventoriyMovementItemModel;
