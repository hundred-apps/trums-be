import { PrismaClient } from "@prisma/client";

const DepartementsModel = new PrismaClient().departements;

export default DepartementsModel;
