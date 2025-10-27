import { PrismaClient } from "@prisma/client";

const PurchaseOrderBankModel = new PrismaClient().purchase_order_bank;

export default PurchaseOrderBankModel;
