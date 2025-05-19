import { PrismaClient } from "@prisma/client";

const PricetagConditionModel = new PrismaClient().pricetag_condition;

export default PricetagConditionModel;
