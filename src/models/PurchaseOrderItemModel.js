import { PrismaClient } from "@prisma/client";

const PurchaseOrderItemModel = new PrismaClient().purchase_order_item;

export default PurchaseOrderItemModel;
