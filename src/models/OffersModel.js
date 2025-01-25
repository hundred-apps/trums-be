import { PrismaClient } from "@prisma/client";

const OffersModel = new PrismaClient().offers;

export default OffersModel;
