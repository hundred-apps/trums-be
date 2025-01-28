import { PrismaClient } from "@prisma/client";

const OrderItemModel = new PrismaClient().order_item;

export default OrderItemModel;
