import { PrismaClient } from "@prisma/client";

const InvoiceTaxModel = new PrismaClient().invoice_tax;

export default InvoiceTaxModel;
