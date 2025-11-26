import MenuModel from "../models/MenuModel";

function buildMenuTree(data) {
  const parents = {};
  const result = [];

  // 1. Kumpulkan semua parent unik dari field parent
  data.forEach((item) => {
    if (item.parent && item.parent.unique_id) {
      const p = item.parent;
      parents[p.unique_id] = { ...p, menus: [] };
    }
  });

  // 2. Proses tiap item
  data.forEach((item) => {
    // Buang field parent biar bersih
    const cleanItem = { ...item };
    delete cleanItem.parent;

    if (item.parent_id && parents[item.parent_id]) {
      // masuk ke dalam parent
      parents[item.parent_id].menus.push(cleanItem);
    } else if (item.parent_id === null) {
      // root tanpa parent
      result.push({ ...cleanItem, menus: [] });
    }
  });

  // 3. Gabungkan parent unik ke root result
  Object.values(parents).forEach((parent) => {
    // kalau parent_id null => dia root
    if (parent.parent_id === null) {
      result.push(parent);
    }
  });

  const cleanedMenu = removeDuplicateInMenus(result);

  return cleanedMenu;
}

function removeDuplicateInMenus(menuList) {
  return menuList.map((menu) => {
    if (!Array.isArray(menu.menus)) return menu;

    const uniqueMap = new Map(); // unique_id → item

    menu.menus.forEach((item) => {
      uniqueMap.set(item.unique_id, item);
    });

    return {
      ...menu,
      menus: Array.from(uniqueMap.values()),
    };
  });
}

export const menuPeople = async (existingData) => {
  var menu = [];

  // 1️⃣ Cek apakah user punya permission "superuser"
  const hasMasterPermission = existingData.user_permissions?.some(
    (perm) => perm.permission?.permission_name === "superuser"
  );

  if (hasMasterPermission) {
    const allMenus = await MenuModel.findMany();

    // Buat map untuk memetakan unique_id → menu
    const menuMap = new Map();

    // Tambahkan properti child untuk setiap menu
    for (const menuItem of allMenus) {
      menuItem.menus = [];
      menuMap.set(menuItem.unique_id, menuItem);
    }

    const roots = [];

    // Hubungkan parent–child berdasarkan parent_id
    for (const menuItem of allMenus) {
      if (menuItem.parent_id && menuMap.has(menuItem.parent_id)) {
        const parent = menuMap.get(menuItem.parent_id);
        parent?.menus.push(menuItem);
      } else {
        // Jika tidak punya parent → root
        roots.push(menuItem);
      }
    }

    // Fungsi rekursif untuk mengurutkan berdasarkan order
    const sortByOrder = (arr) => {
      arr.sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
      for (const item of arr) {
        if (item?.menus.length > 0) sortByOrder(item?.menus);
      }
      return arr;
    };

    // Urutkan dan masukkan ke hasil akhir
    existingData.menu = sortByOrder(roots);
  } else {
    // 2️⃣ Jika bukan superuser, pakai permission biasa
    for (const e of existingData.user_permissions) {
      const currentMenu = e.permission?.menu;

      if (currentMenu) {
        menu.push(currentMenu);
      }

      delete e.permission?.menu;
    }

    // 🔥 Hapus menu duplikat berdasarkan unique_id
    if (menu.length > 0) {
      const dedup = new Map();

      for (const m of menu) {
        console.log(m);

        if (!dedup.has(m.unique_id)) {
          dedup.set(m.unique_id, m);
        }
      }

      menu = Array.from(dedup.values());
    }

    // 🔧 Build tree
    if (menu.length > 0) menu = buildMenuTree(menu);

    // 🔽 Urutkan berdasarkan order dari kecil ke besar
    existingData.menu = menu.sort((a, b) => {
      const orderA = a.order ?? 0;
      const orderB = b.order ?? 0;
      return orderA - orderB;
    });
  }
};
