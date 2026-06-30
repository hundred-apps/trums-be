import { PrismaClient } from "@prisma/client";

const AccountRoleModel = new PrismaClient().account_roles;

export default AccountRoleModel;
