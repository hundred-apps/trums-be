import { PrismaClient } from "@prisma/client";

const CanvassingItemModel = new PrismaClient().canvassing_item;

export default CanvassingItemModel;
