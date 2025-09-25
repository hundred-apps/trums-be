import { PrismaClient } from "@prisma/client";

const AdjustmentsTransactionModel = new PrismaClient().adjustments_transaction;

export default AdjustmentsTransactionModel;
