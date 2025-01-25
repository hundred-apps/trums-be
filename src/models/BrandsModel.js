import { PrismaClient } from "@prisma/client";

const BrandsModel = new PrismaClient().brands;

export default BrandsModel;
