import { PrismaClient } from "@prisma/client";

const RecruitmentsModel = new PrismaClient().recruitments;

export default RecruitmentsModel;
