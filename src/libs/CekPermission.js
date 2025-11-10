import LogModel from "../models/LogModel";

export const CekPermissions = async (user, resource, action, reference_id = false) => {
  if (!user.user_permissions) return false;

  // Daftar penyesuaian nama resource
  const resourceMap = {
    catalogue: "catalogues",
    location: "catalogues",
    menus: "menu",
  };

  // Tangani kasus khusus: catalogues + inventory
  if (resource === "catalogues" && action === "inventory") {
    const hasEither = user.user_permissions.some((e) =>
      ["catalogues-read", "inventory-read"].some((perm) => e.permission.slug.includes(perm))
    );

    return hasEither;
  }

  // Ganti resource jika ada di map
  const fixedResource = resourceMap[resource] || resource;

  if (action === "approve") {
    if (!reference_id) return false;
    // mencari permission yang cocok
    const permissionData = user.user_permissions.find((e) => e.permission.slug.includes(`${fixedResource}-${action}`));

    if (permissionData) {
      if (permissionData.permission.approval_type === "parallel") {
        return true;
      } else {
        const findLog = await LogModel.findMany({
          where: {
            reference_id: reference_id,
            key: "status",
            value: "done",
          },
        });

        // cek step approval
        if (findLog.length === permissionData.permission.approval_length - 1) {
          return true;
        } else if (findLog.length >= permissionData.permission.approval_length) {
          return "Sudah di-approve sebelumnya";
        } else {
          return "Belum bisa lanjut, tunggu step sebelumnya";
        }
      }
    } else {
      // console.log("User tidak memiliki permission ini");
      return "action approve not permitted";
    }
  }

  const hasBaseAction = user.user_permissions.some((e) => e?.permission?.slug.includes(`${fixedResource}-${action}`));

  return hasBaseAction;
};
