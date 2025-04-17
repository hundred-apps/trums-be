import { PrismaClient } from "@prisma/client";

const MaintenanceChecklistModel = new PrismaClient().maintenance_checklist;

export default MaintenanceChecklistModel;
