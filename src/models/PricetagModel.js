import { PrismaClient } from "@prisma/client";

const PriceTagModel = new PrismaClient().pricetag;

export default PriceTagModel;
