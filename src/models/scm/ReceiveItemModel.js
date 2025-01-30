import { PrismaClient } from "@prisma/client";

const ReceiveItemModel = new PrismaClient().receive_item;

export default ReceiveItemModel;
