import { PrismaClient } from "@prisma/client";

const StokOpnameModel = new PrismaClient().stok_opname;

export default StokOpnameModel;
