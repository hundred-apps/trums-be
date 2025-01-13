import express from "express";
import PermissionModel from "../models/PermissionModel";
import { ServicePermissions } from "../services/Permission";
import { GenerateMd5 } from "../libs/HandleGenerate";

const PermissionControllers = express.Router();

const model = PermissionModel;

// create
PermissionControllers.post(`/permission-create`, async (req, res) => {
  try {
    var data = await req.body;
    const slug = data.permission_name.toLowerCase().replace(/ /g, "_");
    const generateId = await GenerateMd5(`${slug}-${data.menu_id}`);

    data = { ...data, unique_id: generateId, slug: slug };

    const permission = new ServicePermissions(data);

    await permission.upsert();

    res.status(201).json({
      success: true,
      message: "berhasil",
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message,
    });
  }
});

// read
PermissionControllers.get(`/permission-read/:uid?`, async (req, res) => {
  try {
    const { uid } = await req.params;
    var result;
    const permission = new ServicePermissions({ unique_id: uid });

    if (uid) {
      const find = await permission.get();

      if (!find) {
        res.status(200).json({
          success: false,
          message: "data tidak ditemukan",
        });
        return;
      }

      result = find;
    } else {
      const find = await permission.getAll();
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
      error: error.message,
    });
  }
});

// update
PermissionControllers.put(`/permission-update/:uid`, async (req, res) => {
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
      error: error.message,
    });
  }
});

// delete
PermissionControllers.delete(`/permission-delete/:uid`, async (req, res) => {
  try {
    const { uid } = await req.params;

    const permission = new ServicePermissions({ unique_id: uid });

    const hapus = await permission.detele();

    if (!hapus.success) {
      return res.status(404).json({
        success: false,
        message: hapus.message,
      });
    }

    res.status(200).json({
      success: true,
      message: "berhasil update",
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message,
    });
  }
});

export default PermissionControllers;
