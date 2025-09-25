import { PrismaClient } from "@prisma/client";

const ReferenceTransactionAdjustmentModel = new PrismaClient().reference_transaction_adjustment;

export default ReferenceTransactionAdjustmentModel;
