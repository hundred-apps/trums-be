import { PrismaClient } from "@prisma/client";

const ChecklistModel = new PrismaClient().checklist;

export default ChecklistModel;
