import { PrismaClient } from "@prisma/client";

const PricelistVariantModel = new PrismaClient().pricelist_variant;

export default PricelistVariantModel;
