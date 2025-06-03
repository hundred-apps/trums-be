import express from "express";
import UserPermissionModel from "../models/UserPermissionModel";
import { ServiceUserPermissions } from "../services/UserPermission";
import { GenerateMd5 } from "../libs/HandleGenerate";
import CekUserAgent from "../libs/CekUserAgent";

const UserPermissionControllers = express.Router();

const model = UserPermissionModel;

// create
UserPermissionControllers.post(`/user-permission-create`, async (req, res) => {
  try {
    var data = await req.body;
    const { result_token } = await req;

    data = { ...data, created_by: result_token?.unique_id || "52c4608c2f126708211b9e0a60eaf050" };

    const user_permission = new ServiceUserPermissions(data);

    const create = await user_permission.upsert();

    res.status(201).json({
      success: true,
      message: "berhasil",
      data: create.message,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
});

// read
UserPermissionControllers.get(`/user-permission-read/:uid?`, async (req, res) => {
  try {
    const { uid } = await req.params;
    var result;
    const user_permission = new ServiceUserPermissions({
      unique_code: uid,
    });

    if (uid) {
      const find = await user_permission.get();

      if (find === null) {
        res.status(200).json({
          success: false,
          message: "data tidak ditemukan",
        });
        return;
      }

      result = find;
    } else {
      const find = await user_permission.getAll();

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
UserPermissionControllers.put(`/user-permission-update/:uid`, async (req, res) => {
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
UserPermissionControllers.post(`/user-permission-delete/:uid`, async (req, res) => {
  try {
    const { uid } = await req.params;

    const user_permission = new ServiceUserPermissions({
      unique_code: uid,
    });

    const hapus = await user_permission.delete();

    if (!hapus.success) {
      res.status(200).json({
        success: false,
        message: hapus.message,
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

export default UserPermissionControllers;
