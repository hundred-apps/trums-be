import { PrismaClient } from "@prisma/client";

const OfferItemVendorTaxModel = new PrismaClient().offers_item_vendor_tax;

export default OfferItemVendorTaxModel;
