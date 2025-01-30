import { PrismaClient } from "@prisma/client";

const CanvassingVendorModel = new PrismaClient().canvassing_vendor;

export default CanvassingVendorModel;
