import { PrismaClient } from "@prisma/client";

const PositionPermissionModel = new PrismaClient().position_permissions;

export default PositionPermissionModel;
