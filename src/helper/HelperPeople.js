export const menuPeople = async (existingData) => {
  const menu = [];

  for (const e of existingData.user_permissions) {
    const parent = e.permission.menu.parent;

    if (parent && !menu.some((m) => m.unique_id === parent.unique_id)) {
      menu.push(parent);
    }

    delete e.permission.menu;
  }

  existingData.menu = menu;
};
