import { PrismaClient } from "@prisma/client";

const AccountMappingModel = new PrismaClient().account_mappings;

export default AccountMappingModel;
