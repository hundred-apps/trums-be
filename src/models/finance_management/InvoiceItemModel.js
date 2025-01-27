import { PrismaClient } from "@prisma/client";

const InvoiceItemModel = new PrismaClient().invoice_item;

export default InvoiceItemModel;
