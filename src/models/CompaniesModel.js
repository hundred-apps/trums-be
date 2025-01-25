import { PrismaClient } from "@prisma/client";

const CompaniesModel = new PrismaClient().companies;

export default CompaniesModel;
