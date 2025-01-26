import { PrismaClient } from "@prisma/client";

const BanksModel = new PrismaClient().banks;

export default BanksModel;
