import { PrismaClient } from "@prisma/client";

const MenuModel = new PrismaClient().menus;

export default MenuModel;
