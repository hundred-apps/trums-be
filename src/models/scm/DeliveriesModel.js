import { PrismaClient } from "@prisma/client";

const DeliveriesModel = new PrismaClient().deliveries;

export default DeliveriesModel;
