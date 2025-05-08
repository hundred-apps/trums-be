import { PrismaClient } from "@prisma/client";

const PricelistPromoModel = new PrismaClient().pricelist_promo;

export default PricelistPromoModel;
