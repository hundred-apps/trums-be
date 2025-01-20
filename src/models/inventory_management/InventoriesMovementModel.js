import { PrismaClient } from "@prisma/client";

const InventoriyMovementModel = new PrismaClient().inventory_movement;

export default InventoriyMovementModel;
