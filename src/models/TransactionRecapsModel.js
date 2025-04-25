import { PrismaClient } from "@prisma/client";

const TransactionRecaps = new PrismaClient().transaction_recaps;

export default TransactionRecaps;
