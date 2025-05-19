import { PrismaClient } from "@prisma/client";

const PricetagVariableModel = new PrismaClient().pricetag_variable;

export default PricetagVariableModel;
