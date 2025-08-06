import { PrismaClient } from "@prisma/client";

const AccountsModel = new PrismaClient().accounts;

export default AccountsModel;
