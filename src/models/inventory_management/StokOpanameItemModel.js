import { PrismaClient } from "@prisma/client";

const StokOpnameItemModel = new PrismaClient().stok_opname_item;

export default StokOpnameItemModel;
