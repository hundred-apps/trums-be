import express from "express";
import PeopleModel from "../models/PeopleModel";
import { ServicesPeople } from "../services/human_capital/People";
import { VerifyToken } from "../libs/jwt";
import { GenerateDate, GenerateMd5 } from "../libs/HandleGenerate";
import UploadFile from "../libs/HandleUpload";
import { DeleteFiles } from "../libs/DeleteFiles";

const PeopleControllers = express.Router();

const model = PeopleModel;

// create
PeopleControllers.post(`/people-create`, UploadFile.single("photo"), async (req, res) => {
  const file = await req.file;

  try {
    var data = await req.body;
    const { result_token } = await req;

    if (result_token) {
      data = { ...data, created_by: result_token.created_by };
    } else {
      // data = { ...data, created_by: null };
    }

    if (!data.unique_id) {
      const generateId = await GenerateMd5(`${data.gid}`);
      data = { ...data, unique_id: generateId };
    }

    if (file) {
      const generateDate = await GenerateDate();

      const dataPhoto = {
        unique_id: file.filename.split(".")[0],
        // reference_id: "",
        filename: file.filename,
        mime_type: file.mimetype,
        image_path: "/files",
        created_at: generateDate,
      };

      data = { ...data, photo: dataPhoto };
    }

    const people = new ServicesPeople(data);

    const create = await people.upsert();

    res.status(201).json({
      success: true,
      message: "berhasil",
      data: create.message,
      token: create.token,
    });
  } catch (error) {
    if (file) {
      await DeleteFiles(file.filename);
    }
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
});

// login
PeopleControllers.post(`/people-login`, async (req, res) => {
  try {
    var data = await req.body;

    const people = new ServicesPeople(data);

    const create = await people.login();

    if (!create.success) {
      return res.status(404).json({
        success: false,
        message: create.message,
      });
    }

    res.status(201).json({
      success: true,
      message: "berhasil",
      token: create.token,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
});

// read
PeopleControllers.get(`/people-read/:uid?`, async (req, res) => {
  try {
    const { uid } = await req.params;
    const people = new ServicesPeople({ unique_id: uid });

    var result;

    if (uid) {
      const find = await people.get();
      if (!find) {
        return res.status(404).json({
          success: false,
          message: "data tidak ditemukan",
        });
      }

      find.departement_name = find.departements ? find.departements.name : null;
      delete find.departements;

      find.position_name = find.positions ? find.positions.name : null;
      delete find.positions;

      result = find;
    } else {
      const find = await people.getAll();
      result = find;
    }

    res.status(200).json({
      success: true,
      message: "berhasil",
      data: result,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
});

// menu
PeopleControllers.get(`/people-menu`, VerifyToken(), async (req, res) => {
  try {
    // Mengambil parameter UID dari request
    const { result_token } = req;

    // Membuat instance dari ServicesPeople dengan UID
    const people = new ServicesPeople({ unique_id: result_token.unique_id });

    // Mencari menu berdasarkan UID
    const find = await people.getMenu();

    if (!find) {
      return res.status(404).json({
        success: false,
        message: "Data tidak ditemukan",
      });
    }

    // Ekstraksi menu dari user permissions
    const menuUser = find.user_permissions.map((e) => e.permission.menu);

    // Mengelompokkan menu menjadi parent dan child
    const groupedMenus = {};

    // Memproses menu berdasarkan parent_id
    menuUser.forEach((menu) => {
      if (menu.parent_id === null) {
        // Menu root (tidak memiliki parent_id)
        groupedMenus[menu.id] = {
          name: menu.name,
          order: menu.order,
          route: menu.route,
          icon: menu.icon,
          children: [],
        };
      } else {
        // Menu dengan parent
        const parentId = menu.parent.id;
        if (!groupedMenus[parentId]) {
          groupedMenus[parentId] = {
            name: menu.parent.name,
            order: menu.parent.order,
            route: menu.parent.route,
            icon: menu.parent.icon,
            children: [],
          };
        }
        groupedMenus[parentId].children.push({
          name: menu.name,
          order: menu.order,
          route: menu.route,
          icon: menu.icon,
        });
      }
    });

    // Mengurutkan child berdasarkan urutan (order)
    Object.values(groupedMenus).forEach((group) => {
      group.children.sort((a, b) => (a.order || 0) - (b.order || 0)); // Null order dianggap 0
    });

    // Mengonversi groupedMenus ke array dan mengurutkan berdasarkan order
    const newMenu = Object.values(groupedMenus).sort((a, b) => (a.order || 0) - (b.order || 0));

    // Menambahkan menu baru ke hasil pencarian
    find.menus = newMenu;

    delete find.user_permissions;

    res.status(200).json({
      success: true,
      message: "Berhasil",
      data: find,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
});

// update
PeopleControllers.put(`/people-update/:uid`, async (req, res) => {
  try {
    const { uid } = await req.params;
    const data = await req.body;

    const update = await model.update({
      where: {
        id: uid,
      },
      data: data,
    });

    res.status(200).json({
      success: true,
      message: "berhasil update",
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
});

// delete
PeopleControllers.delete(`/people-delete/:uid`, async (req, res) => {
  try {
    const { uid } = await req.params;

    const people = new ServicesPeople({ unique_code: uid });

    const hapus = await people.detele();

    if (!hapus.success) {
      return res.status(404).json({
        success: false,
        message: hapus.message,
      });
    }

    res.status(200).json({
      success: true,
      message: "berhasil delete",
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
});

export default PeopleControllers;
