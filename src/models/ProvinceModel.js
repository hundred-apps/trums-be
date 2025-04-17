import { PrismaClient } from "@prisma/client";

const ProvinceModel = new PrismaClient().provinces;

export default ProvinceModel;
