import express from "express";
import PeopleModel from "../models/PeopleModel";
import { ServicesPeople } from "../services/human_capital/People";
import CekUserAgent from "../libs/CekUserAgent";
import { VerifyToken } from "../libs/jwt";
import { GenerateDate, GenerateMd5 } from "../libs/HandleGenerate";
import UploadFile from "../libs/HandleUpload";

const PeopleControllers = express.Router();

const model = PeopleModel;

// create
PeopleControllers.post(`/people-create`, UploadFile.single("photo"), async (req, res) => {
  try {
    var data = await req.body;
    var date = await GenerateDate();
    const file = await req.file;
    const { result_token } = await req;

    if (result_token) {
      data = { ...data, created_by: result_token.created_by };
    } else {
      data = { ...data, created_by: null };
    }

    if (!data.unique_id) {
      const generateId = await GenerateMd5(`${data.name}-${date}`);
      data = { ...data, unique_id: generateId };
    }

    const uCode = await GenerateMd5(`${data.unique_id}-${date}`);

    data = { ...data, unique_code: uCode };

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
PeopleControllers.get(`/people-menu/:uid?`, async (req, res) => {
  try {
    const { uid } = await req.params;
    const people = new ServicesPeople({ unique_id: uid });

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

    var menuUser = [];
    find.user_permissions.forEach((e) => {
      menuUser.push(e.permission.menu);
    });

    console.log(menuUser);
    find.menus = menuUser;

    res.status(200).json({
      success: true,
      message: "berhasil",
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
