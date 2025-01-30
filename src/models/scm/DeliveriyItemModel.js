import { PrismaClient } from "@prisma/client";

const DeliveryItemModel = new PrismaClient().delivery_items;

export default DeliveryItemModel;
