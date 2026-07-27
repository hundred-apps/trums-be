import { PrismaClient } from "@prisma/client";

const InventoryMovementAddressModel = new PrismaClient().inventory_movement_address;

export default InventoryMovementAddressModel;
