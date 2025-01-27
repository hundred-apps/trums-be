import { PrismaClient } from "@prisma/client";

const BudgetsModel = new PrismaClient().budgets;

export default BudgetsModel;
