import { PrismaClient } from "@prisma/client";

const MaintenanceTeamModel = new PrismaClient().maintenance_team;

export default MaintenanceTeamModel;
