import { PrismaClient } from "@prisma/client";

const InspectionItemModel = new PrismaClient().inspection_item;

export default InspectionItemModel;
