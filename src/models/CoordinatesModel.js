import { PrismaClient } from "@prisma/client";

const CoordinatesModel = new PrismaClient().coordinates;

export default CoordinatesModel;
