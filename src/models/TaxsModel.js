import { PrismaClient } from "@prisma/client";

const TaxsModel = new PrismaClient().taxs;

export default TaxsModel;
