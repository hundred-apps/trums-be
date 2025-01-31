import { PrismaClient } from "@prisma/client";

const CanvassingVendorTaxModel = new PrismaClient().canvassing_vendor_tax;

export default CanvassingVendorTaxModel;
