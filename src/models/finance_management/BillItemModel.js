import { PrismaClient } from "@prisma/client";

const BillItemModel = new PrismaClient().bill_item;

export default BillItemModel;
