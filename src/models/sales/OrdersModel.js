import { PrismaClient } from "@prisma/client";

const OrdersModel = new PrismaClient().orders;

export default OrdersModel;
