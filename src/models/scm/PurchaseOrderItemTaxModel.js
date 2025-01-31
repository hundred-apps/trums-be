import { PrismaClient } from "@prisma/client";

const PurchaseOrderItemTaxModel = new PrismaClient().purchase_order_item_tax;

export default PurchaseOrderItemTaxModel;
