import { PrismaClient } from "@prisma/client";

const LogModel = new PrismaClient().log;

export default LogModel;
