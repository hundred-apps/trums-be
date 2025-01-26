import { PrismaClient } from "@prisma/client";

const BankAccountsModel = new PrismaClient().bank_accounts;

export default BankAccountsModel;
