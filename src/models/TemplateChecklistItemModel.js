import { PrismaClient } from "@prisma/client";

const TemplateChecklistItemModel = new PrismaClient().template_checklist_item;

export default TemplateChecklistItemModel;
