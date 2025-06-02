import { PrismaClient } from "@prisma/client";

const TemplateChecklistInventoryModel = new PrismaClient().template_checklist_inventory;

export default TemplateChecklistInventoryModel;
