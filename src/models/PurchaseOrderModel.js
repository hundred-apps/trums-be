import { PrismaClient } from "@prisma/client";

const PurchaseOrder = new PrismaClient().purchase_order;

export default PurchaseOrder;
