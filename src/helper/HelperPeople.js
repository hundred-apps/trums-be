export const menuPeople = async (existingData) => {
  const menu = [];

  for (const e of existingData.user_permissions) {
    const currentMenu = e.permission?.menu;
    const parent = currentMenu?.parent;

    // Gunakan parent jika ada, kalau tidak pakai menu itu sendiri
    const targetMenu = parent ?? currentMenu;

    if (targetMenu && !menu.some((m) => m.unique_id === targetMenu.unique_id)) {
      menu.push(targetMenu);
    }

    // Hapus menu dari permission agar tidak duplikat data
    delete e.permission?.menu;
  }

  // Urutkan berdasarkan 'order' dari kecil ke besar
  existingData.menu = menu.sort((a, b) => {
    const orderA = a.order ?? 0;
    const orderB = b.order ?? 0;
    return orderA - orderB;
  });
};
