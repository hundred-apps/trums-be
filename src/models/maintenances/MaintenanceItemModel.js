import { PrismaClient } from "@prisma/client";

const MaintenanceItemModel = new PrismaClient().maintenance_item;

export default MaintenanceItemModel;
