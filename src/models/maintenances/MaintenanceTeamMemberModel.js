import { PrismaClient } from "@prisma/client";

const MaintenanceTeamMemberModel = new PrismaClient().maintenance_team_member;

export default MaintenanceTeamMemberModel;
