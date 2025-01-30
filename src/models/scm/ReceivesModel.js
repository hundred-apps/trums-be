import { PrismaClient } from "@prisma/client";

const ReceivesModel = new PrismaClient().receives;

export default ReceivesModel;
