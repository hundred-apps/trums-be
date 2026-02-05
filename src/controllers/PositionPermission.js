import express from "express";
import PositionPermissionModel from "../models/PositinPermissionModel";
import { ServicePositionPermissions } from "../services/PositionPermission";
import { BaseResponse } from "../libs/BaseRespon";
import { HelperDelete } from "../helper/HelperDelete";
import ps from "../models/PrismaModel";

const PositionPermissionControllers = express.Router();

const model = PositionPermissionModel;

// create
PositionPermissionControllers.post(`/position-permission-create`, async (req, res) => {
  try {
    var data = await req.body;

    const position_permission = new ServicePositionPermissions(data);
    const upsert = await position_permission.upsert();

    await BaseResponse(res, 201, req.result_token, upsert.message);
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
        return await BaseResponse(res, 404, req.result_token, result, "data tidak ditemukan", false);

        return;
      }

      result = find;
    } else {
      const find = await position_permission.getAll();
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
PositionPermissionControllers.post(`/position-permission-delete`, async (req, res) => {
  try {
    var data = await req.body;
    const { result_token } = await req;

    const upsert = await ps.$transaction(async (tx) => {
      for (const e of data) {
        const hapusData = { unique_id: e, created_by: result_token?.unique_id };
        const hapus = await HelperDelete(tx, "position_permissions", hapusData);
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

export default PositionPermissionControllers;
