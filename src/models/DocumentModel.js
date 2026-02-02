import { PrismaClient } from "@prisma/client";

const DocumentModel = new PrismaClient().documents;

export default DocumentModel;
