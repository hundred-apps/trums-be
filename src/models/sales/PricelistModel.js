import { PrismaClient } from "@prisma/client";

const PricelistModel = new PrismaClient().pricelist;

export default PricelistModel;
