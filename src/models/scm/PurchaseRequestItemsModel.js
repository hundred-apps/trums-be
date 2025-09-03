import { PrismaClient } from "@prisma/client";

const PurchaseRequestItemsModel = new PrismaClient().purchase_request_items;

export default PurchaseRequestItemsModel;
