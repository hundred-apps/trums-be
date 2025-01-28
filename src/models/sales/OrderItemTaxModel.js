import { PrismaClient } from "@prisma/client";

const OrderItemTaxModel = new PrismaClient().order_item_tax;

export default OrderItemTaxModel;
