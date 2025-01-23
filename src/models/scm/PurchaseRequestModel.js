import { PrismaClient } from "@prisma/client";

const PurchaseRequestModel = new PrismaClient().purchase_request;

export default PurchaseRequestModel;
