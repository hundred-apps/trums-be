import { PrismaClient } from "@prisma/client";

const ItemRequestTrailModel = new PrismaClient().item_request_trail;

export default ItemRequestTrailModel;
