import express from "express";
import UserPermissionModel from "../models/UserPermissionModel";
import { ServiceUserPermissions } from "../services/UserPermission";
import { GenerateMd5 } from "../libs/HandleGenerate";
import CekUserAgent from "../libs/CekUserAgent";
import ps from "../models/PrismaModel";
import { BaseResponse } from "../libs/BaseRespon";
import { HelperDelete } from "../helper/HelperDelete";

const UserPermissionControllers = express.Router();

const model = UserPermissionModel;

// create
UserPermissionControllers.post(`/user-permission-create`, async (req, res) => {
  try {
    var data = await req.body;
    const { result_token } = await req;

    data = { ...data, created_by: result_token?.unique_id || "52c4608c2f126708211b9e0a60eaf050" };

    const user_permission = new ServiceUserPermissions(data);

    const upsert = await ps.$transaction(async (tx) => {
      return await user_permission.upsert(tx);
    });

    await BaseResponse(res, 201, req.result_token, upsert.message);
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
        return await BaseResponse(res, 404, req.result_token, result, "data tidak ditemukan", false);

        return;
      }

      result = find;
    } else {
      const find = await user_permission.getAll();

      result = find;
    }

    await BaseResponse(res, 200, req.result_token, result);
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
});

// delete
UserPermissionControllers.post(`/user-permission-delete`, async (req, res) => {
  try {
    var data = await req.body;
    const { result_token } = await req;

    const upsert = await ps.$transaction(async (tx) => {
      for (const e of data) {
        const hapusData = { unique_id: e, created_by: result_token?.unique_id };
        const hapus = await HelperDelete(tx, "user_permission", hapusData);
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

export default UserPermissionControllers;
