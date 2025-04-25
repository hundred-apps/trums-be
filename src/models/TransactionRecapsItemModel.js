import { PrismaClient } from "@prisma/client";

const TransactionRecapsItemsModels = new PrismaClient().transaction_recaps_item;

export default TransactionRecapsItemsModels;
