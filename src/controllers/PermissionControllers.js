import express from "express";
import PermissionModel from "../models/PermissionModel";
import { ServicePermissions } from "../services/Permission";
import { GenerateMd5 } from "../libs/HandleGenerate";
import { VerifyToken } from "../libs/jwt";
import { ServicesNotification } from "../libs/handleNotification";
import ps from "../models/PrismaModel";

const PermissionControllers = express.Router();

const model = PermissionModel;

// create
PermissionControllers.post(`/permission-create`, VerifyToken(), async (req, res) => {
  try {
    var data = await req.body;
    const { result_token } = await req;

    data = { ...data, created_by: result_token?.unique_id || "52c4608c2f126708211b9e0a60eaf050" };

    const permission = new ServicePermissions(data);

    const upsert = await ps.$transaction(async (tx) => {
      return await permission.upsert(tx);
    });

    res.status(201).json({
      success: true,
      message: "berhasil",
      data: upsert.message,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
});

// read
PermissionControllers.get(`/permission-read/:uid?`, VerifyToken("read_permission"), async (req, res) => {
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
      message: error.message,
    });
  }
});

//test permission
PermissionControllers.get(`/test-permission/:uid`, VerifyToken(), async (req, res) => {
  try {
    const { result_token } = await req;

    res.status(200).json({
      success: true,
      message: "berhasil",
      data: result_token,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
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
PermissionControllers.post(`/permission-delete/:uid`, async (req, res) => {
  try {
    const { uid } = await req.params;

    const permission = new ServicePermissions({ unique_id: uid });

    const hapus = await permission.delete();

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

export default PermissionControllers;
