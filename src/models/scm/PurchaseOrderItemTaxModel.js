import { PrismaClient } from "@prisma/client";

const PurchaseOrderItemTax = new PrismaClient().purchase_order_item_tax;

export default PurchaseOrderItemTax;
