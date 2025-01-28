import { PrismaClient } from "@prisma/client";

const ContractsModel = new PrismaClient().contracts;

export default ContractsModel;
