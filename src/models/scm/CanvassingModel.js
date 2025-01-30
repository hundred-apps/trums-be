import { PrismaClient } from "@prisma/client";

const CanvassingModel = new PrismaClient().canvassing;

export default CanvassingModel;
