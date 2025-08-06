import { PrismaClient } from "@prisma/client";

const TransactionItemsModel = new PrismaClient().transaction_items;

export default TransactionItemsModel;
