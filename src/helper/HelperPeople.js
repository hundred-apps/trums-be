import FilesModel from "../models/FilesModel";
import MenuModel from "../models/MenuModel";

function buildMenuTree(data) {
  const map = {};
  const roots = [];

  // Step 1 — map data utama
  data.forEach((item) => {
    const { parent, ...cleanItem } = item;
    map[item.unique_id] = { ...cleanItem, menus: [] };
  });

  // Step 2 — pastikan parent yang hilang dibuat (TANPA push ke root)
  data.forEach((item) => {
    if (item.parent_id && !map[item.parent_id]) {
      const parentData = item.parent;
      if (parentData) {
        const { menus, parent, ...cleanParent } = parentData;
        map[item.parent_id] = { ...cleanParent, menus: [] };
      }
    }
  });

  // Step 3 — susun tree
  Object.values(map).forEach((item) => {
    if (item.parent_id && map[item.parent_id]) {
      map[item.parent_id].menus.push(item);
    } else if (!item.parent_id) {
      roots.push(item);
    }
  });

  // Step 4 — hilangkan root yang menjadi child
  const childIds = new Set();
  Object.values(map).forEach((p) => {
    p.menus.forEach((c) => childIds.add(c.unique_id));
  });

  return roots.filter((r) => !childIds.has(r.unique_id));
}

export const menuPeople = async (existingData) => {
  var menu = [];

  // 1️⃣ Cek apakah user punya permission "superuser"
  const hasMasterPermission = existingData.user_permissions?.some(
    (perm) => perm.permission?.permission_name === "superuser",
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

    // 🔥 Jika ada permission slug diawali "purchase-order", tampilkan menu Sales & Supply Chain Management
    const hasPurchaseOrder = existingData.user_permissions?.some((e) =>
      e.permission?.slug?.startsWith("purchase-order"),
    );

    if (hasPurchaseOrder) {
      const purchaseOrderMenus = await MenuModel.findMany({
        where: {
          route: {
            in: ["/sales", "/sales/order", "/supply-chain-management", "/supply-chain-management/purchase/order"],
          },
        },
      });

      menu.push(...purchaseOrderMenus);
    }

    // 🔥 Hapus menu duplikat berdasarkan unique_id
    if (menu.length > 0) {
      const dedup = new Map();

      for (const m of menu) {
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

export const FindFilesPeople = async (existingData) => {
  let files = [];

  const findFiles = await FilesModel.findMany({
    where: {
      reference: "people",
      reference_id: existingData.unique_id,
      type: {
        not: null,
      },
    },
  });

  if (findFiles?.length > 0) files = findFiles;

  existingData.files = await files;
};
