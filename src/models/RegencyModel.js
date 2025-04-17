import { PrismaClient } from "@prisma/client";

const RegencyModel = new PrismaClient().regencies;

export default RegencyModel;
