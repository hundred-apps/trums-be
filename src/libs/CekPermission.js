export const CekPermissions = (user, resource, action) => {
  if (!user.user_permissions) return false;

  // Daftar pengecualian atau penyesuaian nama resource
  const resourceMap = {
    catalogue: "catalogues",
    location: "catalogues",
    // tambahkan resource lain di sini sesuai kebutuhan
  };

  // Ganti resource jika ada di daftar map, kalau tidak biarkan apa adanya
  const fixedResource = resourceMap[resource] || resource;

  const hasBaseAction = user.user_permissions.some((e) => e.permission.slug.includes(`${fixedResource}-${action}`));

  return hasBaseAction;
};
