import { PrismaClient } from "@prisma/client";

const TemplateChecklistModel = new PrismaClient().template_checklist;

export default TemplateChecklistModel;
