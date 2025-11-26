import express from "express";
import PermissionModel from "../models/PermissionModel";
import { ServicePermissions } from "../services/Permission";
import { GenerateMd5 } from "../libs/HandleGenerate";
import { VerifyToken } from "../libs/jwt";
import { ServicesNotification } from "../libs/handleNotification";
import ps from "../models/PrismaModel";
import { BaseResponse } from "../libs/BaseRespon";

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

    await BaseResponse(res, 201, req.result_token, upsert.message);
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
        return await BaseResponse(res, 404, req.result_token, result, "data tidak ditemukan", false);

        return;
      }

      result = find;
    } else {
      const find = await permission.getAll();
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

// check permission
PermissionControllers.post(`/check-permission`, VerifyToken(), async (req, res) => {
  try {
    const body = req.body;

    // 1️⃣ Cek apakah user adalah super_user
    const isSuperUser = req.result_token.user_permissions.some((item) => item.permission?.slug === "superuser");

    // Kalau super_user, langsung true
    if (isSuperUser) {
      return res.status(200).json({
        success: true,
        message: "berhasil",
        data: true,
      });
    }

    // 2️⃣ Kalau bukan super_user → cek slug biasa
    const exists = req.result_token.user_permissions.some((item) => item.permission?.slug === body.slug);

    res.status(200).json({
      success: true,
      message: "berhasil",
      data: exists,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
});

// delete
PermissionControllers.post(`/permission-delete`, async (req, res) => {
  try {
    const data = await req.body;

    for (const uid of data) {
      const permission = new ServicePermissions({ unique_id: uid });

      const hapus = await permission.delete();
    }

    await BaseResponse(res, 201, req.result_token, false, "berhasil delete");
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
});

export default PermissionControllers;
