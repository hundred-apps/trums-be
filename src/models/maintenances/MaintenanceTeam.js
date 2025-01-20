import { PrismaClient } from "@prisma/client";

const MaintenanceTeam = new PrismaClient().maintenance_team;

export default MaintenanceTeam;
