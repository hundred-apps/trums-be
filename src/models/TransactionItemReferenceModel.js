import { PrismaClient } from "@prisma/client";

const TransactionItemReferenceModel = new PrismaClient().transaction_item_reference;

export default TransactionItemReferenceModel;
