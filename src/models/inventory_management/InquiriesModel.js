import { PrismaClient } from "@prisma/client";

const InquiriesModel = new PrismaClient().inquiries;

export default InquiriesModel;
