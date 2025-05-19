import { PrismaClient } from "@prisma/client";

const PriceTagItemModel = new PrismaClient().pricetag_item;

export default PriceTagItemModel;
