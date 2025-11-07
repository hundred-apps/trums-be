export const CekPermissions = (user, resource, action) => {
  if (!user.user_permissions) return false;

  // Daftar penyesuaian nama resource
  const resourceMap = {
    catalogue: "catalogues",
    location: "catalogues",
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

  const hasBaseAction = user.user_permissions.some((e) => e.permission.slug.includes(`${fixedResource}-${action}`));

  return hasBaseAction;
};
