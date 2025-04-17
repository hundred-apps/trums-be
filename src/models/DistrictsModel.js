import { PrismaClient } from "@prisma/client";

const DistrictModel = new PrismaClient().districts;

export default DistrictModel;
