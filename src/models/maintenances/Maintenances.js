import { PrismaClient } from "@prisma/client";

const MaintenancesModel = new PrismaClient().maintenances;

export default MaintenancesModel;
