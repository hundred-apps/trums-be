import { PrismaClient } from "@prisma/client";

const TransactionsModel = new PrismaClient().transactions;

export default TransactionsModel;
