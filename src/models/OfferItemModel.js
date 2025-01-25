import { PrismaClient } from "@prisma/client";

const OfferItemVendorModel = new PrismaClient().offer_item_vendor;

export default OfferItemVendorModel;
