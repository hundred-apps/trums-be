import { PrismaClient } from "@prisma/client";

const FileTransactionModel = new PrismaClient().file_transaction;

export default FileTransactionModel;
