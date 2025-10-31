import UserPermissionModel from "../models/UserPermissionModel";

export const menuPeople = async (existingData) => {
  const menu = [];

  for (const e of existingData.user_permissions) {
    const parent = e.permission.menu.parent;
    if (parent && !menu.some((m) => m.unique_id === parent.unique_id)) {
      menu.push(parent);
    }

    delete e.permission.menu;
  }

  // const findUserMenu = await UserPermissionModel.findMany({
  //   where: {
  //     people_id: existingData.unique_id,
  //   },
  //   include: {
  //     permission: {
  //       include: {
  //         menu: {
  //           include: {
  //             menus: {
  //               orderBy: {
  //                 order: "asc",
  //               },
  //               include: {
  //                 parent: true,
  //               },
  //               // select: {
  //               //   unique_id: true,
  //               //   name: true,
  //               //   parent_id: true,
  //               //   route: true,
  //               //   icon: true,
  //               //   order: true,
  //               // },
  //             },
  //           },
  //         },
  //       },
  //     },
  //   },
  // });

  // for (const e of findUserMenu) {
  //   const data = {
  //     unique_id: e.permission.unique_id,
  //     name: e.permission.menu.name,
  //     parent_id: e.permission.menu.parent_id,
  //     route: e.permission.menu.route,
  //     icon: e.permission.menu.icon,
  //     order: e.permission.menu.order,
  //     menus: e.permission.menu.menus,
  //   };

  //   menu.push(data);
  // }

  existingData.menu = menu;
};
