import { PrismaClient } from "@prisma/client";

const PricelistVariantTypeModel = new PrismaClient().pricelist_variant_type;

export default PricelistVariantTypeModel;
