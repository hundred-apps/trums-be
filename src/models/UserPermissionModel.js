import { PrismaClient } from "@prisma/client";

const UserPermissionModel = new PrismaClient().user_permissions;

export default UserPermissionModel;
