import { PrismaClient } from "@prisma/client";

const PermissionModel = new PrismaClient().permissions;

export default PermissionModel;
