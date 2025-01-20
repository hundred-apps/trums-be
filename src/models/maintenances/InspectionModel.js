import { PrismaClient } from "@prisma/client";

const InspectionModel = new PrismaClient().inspections;

export default InspectionModel;
