import { PrismaClient } from "@prisma/client";

const TaxItemModel = new PrismaClient().tax_item;

export default TaxItemModel;
