import { PrismaClient } from "@prisma/client";

const PricelistItemModel = new PrismaClient().pricelist_item;

export default PricelistItemModel;
