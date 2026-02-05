import { PrismaClient } from "@prisma/client";

const SubstitutionNameModel = new PrismaClient().substitution_name;

export default SubstitutionNameModel;
