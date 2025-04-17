import { PrismaClient } from "@prisma/client";

const VillageModel = new PrismaClient().villages;

export default VillageModel;
