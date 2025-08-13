import { PrismaClient } from "@prisma/client";

const FilesInvoice = new PrismaClient().files_invoice;

export default FilesInvoice;
