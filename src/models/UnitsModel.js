import { PrismaClient } from "@prisma/client";

const UnitsModel = new PrismaClient().units;

export default UnitsModel;
