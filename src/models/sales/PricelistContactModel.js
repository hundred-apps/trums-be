import { PrismaClient } from "@prisma/client";

const PricelistContactModel = new PrismaClient().pricelist_contact;

export default PricelistContactModel;
