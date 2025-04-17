import { PrismaClient } from "@prisma/client";

const MaintenanceOptionsModel = new PrismaClient().maintenance_options;

export default MaintenanceOptionsModel;
