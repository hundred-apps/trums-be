export const CekPermissions = (user, resource, action) => {
  if (!user.user_permissions) return false;

  const hasBaseAction = user.user_permissions.some((e) => e.permission.slug.includes(`${resource}-${action}`));

  return hasBaseAction;
};
