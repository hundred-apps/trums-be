import { PrismaClient } from "@prisma/client";

const CanvassingVendorTax = new PrismaClient().canvassing_vendor_tax;

export default CanvassingVendorTax;
