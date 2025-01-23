import { PrismaClient } from "@prisma/client";

const ItemRequestModel = new PrismaClient().item_request;

export default ItemRequestModel;
