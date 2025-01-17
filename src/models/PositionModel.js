import { PrismaClient } from "@prisma/client";

const PositionModel = new PrismaClient().positions;

export default PositionModel;
