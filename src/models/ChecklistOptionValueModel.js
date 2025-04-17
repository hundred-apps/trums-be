import { PrismaClient } from "@prisma/client";

const ChecklistOptionValueModel = new PrismaClient().checklist_option_value;

export default ChecklistOptionValueModel;
