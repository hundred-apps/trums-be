import express from "express";
import PeopleModel from "../models/PeopleModel";
import { ServicesPeople } from "../services/human_capital/People";
import { RefreshToken, VerifyToken } from "../libs/jwt";
import { GenerateDate } from "../libs/HandleGenerate";
import UploadFile from "../libs/HandleUpload";
import { DeleteFiles } from "../libs/DeleteFiles";
import ps from "../models/PrismaModel";
import MaintenanceTeamModel from "../models/maintenances/MaintenanceTeamModel";
import { BaseResponse } from "../libs/BaseRespon";
import { HelperDelete } from "../helper/HelperDelete";
import { InsertPeopleDevices } from "../helper/HelperPeopleDevices";
import PeopleDevicesModel from "../models/PeopleDevicesModel";
import { ServiceContact } from "../services/Contact";
import ContactModel from "../models/ContactModel";

const PeopleControllers = express.Router();

// create
PeopleControllers.post(`/people-create`, UploadFile.any("photo"), async (req, res) => {
  const files = await req.files;

  let savedFiles = files;

  try {
    var data = await req.body;

    const rootFiles = []; // files[i]
    // const itemFiles = []; // files[i]
    for (const f of files) {
      const index = rootFiles.length;

      let m;

      if (f.fieldname === "photo") {
        rootFiles.push({
          ...f,
          type: req.body.photo?.[index]?.type || null,
        });
        continue;
      }

      m = f.fieldname.match(/^photo\[(\d+)\]$/);
      if (m) {
        const index = Number(m[1]);

        rootFiles[index] = {
          ...f,
          type: req.body.photo?.[index]?.type || null,
        };
        continue;
      }

      // ✅ inspection_item[i][files]
      // m = f.fieldname.match(/^inspection_item\[(\d+)\]\[files\]$/);
      // if (m) {
      //   (itemFiles[m[1]] ??= []).push(f);

      //   continue
      // }
    }

    data.photo = rootFiles;

    const result = await ps.$transaction(async (tx) => {
      const create = await new ServicesPeople(data).upsert(tx);

      if (!create.success) {
        throw {
          status: create.status,
          message: create.message,
        };
      }

      // cek contact
      const findContact = await tx.contacts.findFirst({
        where: {
          internal_id: create.message.unique_id,
        },
      });

      if (findContact) {
        var contact = findContact;
      }

      // create contact jika belum ada
      if (!findContact) {
        const dataContact = {
          name: create.message.name,
          email: create.message.email,
          phone: create.message.phone,
          internal_id: create.message.unique_id,
        };

        const createContact = await new ServiceContact(dataContact).upsert(tx);

        if (!createContact.success) {
          throw {
            status: createContact.status,
            message: createContact.message,
          };
        }

        contact = createContact.message;
      }

      create.message.contact = contact;

      delete create.message.contacts;
      delete create.message.user_permissions;

      return create;
    });

    res.status(201).json({
      success: true,
      message: "berhasil",
      data: result.message,
      token: result.token,
    });
  } catch (error) {
    if (savedFiles && savedFiles?.length >= 1) {
      for (const filePath of savedFiles) {
        await DeleteFiles(filePath.filename);
      }
    }

    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
});

// read
PeopleControllers.post(`/people-read/:gid?`, async (req, res) => {
  try {
    const { gid } = await req.params;
    const body = await req.body;

    let data;

    if (body.phone) {
      let phone = body.phone.trim();

      // Hapus semua tanda +
      phone = phone.replace(/\+/g, "");

      data = { phone };
    } else {
      data = Number.isInteger(+gid) ? { gid: +gid } : { unique_id: gid };
    }

    const people = new ServicesPeople(data);

    var result;

    if (gid || body.phone) {
      const find = await people.getGid();
      if (!find) {
        return res.status(404).json({
          success: false,
          message: "data tidak ditemukan",
        });
      }

      delete find.contacts;

      const findCOntact = await ContactModel.findFirst({
        where: {
          internal_id: find.unique_id,
          name: find.name,
          phone: find.phone,
        },
      });

      if (findCOntact) {
        find.contact = findCOntact;
      }

      result = find;
    } else {
      const find = await people.getAll();
      result = find;
    }

    await BaseResponse(res, 200, req.result_token, result, "berhasil");
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
});

// read people - team
PeopleControllers.post(`/read-people-team`, VerifyToken(), async (req, res) => {
  try {
    const data = await req.body;
    let result;

    const findPeople = await PeopleModel.findMany({
      where: {
        name: {
          contains: data.keyword,
        },
      },
    });

    const findTeam = await MaintenanceTeamModel.findMany({
      where: {
        name: {
          contains: data.keyword,
        },
      },
    });

    result = {
      people: findPeople,
      team: findTeam,
    };

    await BaseResponse(res, 200, req.result_token, result);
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

// logout
PeopleControllers.get(`/people-logout`, VerifyToken(), async (req, res) => {
  try {
    var data = await req.body;
    data = { ...data, access_token: req.token };

    const people = new ServicesPeople(data);
    const logout = await people.logout();

    await BaseResponse(res, 201, req.result_token, false, "berhasil logout");
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
});

// delete
PeopleControllers.post(`/people-delete`, VerifyToken(), async (req, res) => {
  try {
    var data = await req.body;
    const { result_token } = await req;

    const upsert = await ps.$transaction(async (tx) => {
      for (const e of data) {
        const hapusData = { unique_id: e, created_by: result_token?.unique_id };
        const hapus = await HelperDelete(tx, "people", hapusData, true);
      }
    });

    await BaseResponse(res, 201, req.result_token, false, "berhasil delete");
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
});

// refresh
PeopleControllers.post(`/people-refresh`, VerifyToken(), async (req, res) => {
  try {
    var data = await req.body;
    const { headers } = req;
    const authHeader = headers.authorization;
    const token = authHeader.split(" ")[1];
    const type = data.type ? data.type : "basic";

    const refresh = await RefreshToken(token, type);

    res.status(201).json({
      success: true,
      message: "berhasil",
      refresh_token: refresh,
      // token: create.token,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error,
    });
  }
});

export default PeopleControllers;
