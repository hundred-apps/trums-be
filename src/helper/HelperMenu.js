export const MenuChild = async (data) => {
  // Buat map untuk memetakan unique_id → menu
  const menuMap = new Map();

  // Tambahkan properti child untuk setiap menu
  for (const menuItem of data) {
    menuItem.menus = [];
    menuMap.set(menuItem.unique_id, menuItem);
  }

  const roots = [];

  // Hubungkan parent–child berdasarkan parent_id
  for (const menuItem of data) {
    if (menuItem.parent_id && menuMap.has(menuItem.parent_id)) {
      const parent = menuMap.get(menuItem.parent_id);
      parent.menus.push(menuItem);
    } else {
      // Jika tidak punya parent → root
      roots.push(menuItem);
    }
  }

  // Fungsi rekursif untuk mengurutkan berdasarkan order
  const sortByOrder = (arr) => {
    arr.sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
    for (const item of arr) {
      if (item.menus.length > 0) sortByOrder(item.menus);
    }
    return arr;
  };

  // Urutkan dan masukkan ke hasil akhir
  data = sortByOrder(roots);
};
