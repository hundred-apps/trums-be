import { PrismaClient } from "@prisma/client";

const OfferItemVendorModel = new PrismaClient().offers_item_vendor;

export default OfferItemVendorModel;
