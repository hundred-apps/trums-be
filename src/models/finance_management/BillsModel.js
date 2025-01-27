import { PrismaClient } from "@prisma/client";

const BillsModel = new PrismaClient().bills;

export default BillsModel;
