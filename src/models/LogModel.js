import { PrismaClient } from "@prisma/client";

const LogModel = new PrismaClient().logs;

export default LogModel;
