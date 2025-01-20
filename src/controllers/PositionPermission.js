import express from "express";
import PositionPermissionModel from "../models/PositinPermissionModel";
import { ServicePositionPermissions } from "../services/PositionPermission";
import { GenerateMd5 } from "../libs/HandleGenerate";

const PositionPermissionControllers = express.Router();

const model = PositionPermissionModel;

// create
PositionPermissionControllers.post(`/position-permission-create`, async (req, res) => {
  try {
    var data = await req.body;
    const { result_token } = await req;

    data = { ...data, created_by: "6e4de569e4c7e869ea3a9c9de128148a" };

    // Jika request datang dari browser, generate unique_id
    if (!data.unique_id) {
      const generateId = await GenerateMd5(`${data.unique_code}`);
      data = { ...data, unique_id: generateId };
    }

    const position_permission = new ServicePositionPermissions(data);

    await position_permission.upsert();

    res.status(201).json({
      success: true,
      message: "berhasil",
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
});

// read
PositionPermissionControllers.get(`/position-permission-read/:uid?`, async (req, res) => {
  try {
    const { uid } = await req.params;
    var result;
    const position_permission = new ServicePositionPermissions({ unique_id: uid });

    if (uid) {
      const find = await position_permission.get();

      if (!find) {
        res.status(200).json({
          success: false,
          message: "data tidak ditemukan",
        });
        return;
      }

      result = find;
    } else {
      const find = await position_permission.getAll();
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

// update
PositionPermissionControllers.put(`/position-permission-update/:uid`, async (req, res) => {
  try {
    const { uid } = await req.params;
    const data = await req.body;

    const update = await model.update({
      where: {
        unique_id: uid,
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
PositionPermissionControllers.delete(`/position-permission-delete/:uid`, async (req, res) => {
  try {
    const { uid } = await req.params;
    const position_permission = new ServicePositionPermissions({ unique_id: uid });

    const find = await position_permission.detele();

    if (!find.success) {
      res.status(200).json({
        success: false,
        message: find.message,
      });
      return;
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

export default PositionPermissionControllers;
