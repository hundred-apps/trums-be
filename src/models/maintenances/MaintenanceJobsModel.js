import { PrismaClient } from "@prisma/client";

const MaintenanceJobsModel = new PrismaClient().maintenance_jobs;

export default MaintenanceJobsModel;
