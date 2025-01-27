import { PrismaClient } from "@prisma/client";

const InvoicesModel = new PrismaClient().invoices;

export default InvoicesModel;
