import express from "express";
import BrandsModel from "../models/BrandsModel";
import { VerifyToken } from "../libs/jwt";
import { ServiceApprovalPermissionPic } from "../services/ApprovalPermissionPic";
import ps from "../models/PrismaModel";
import { BaseResponse } from "../libs/BaseRespon";
import { HelperDelete } from "../helper/HelperDelete";

const ApprovalPermissionPicControllers = express.Router();

const model = BrandsModel;

// create
ApprovalPermissionPicControllers.post(`/approval-permission-pic-create`, VerifyToken(), async (req, res) => {
  try {
    var data = await req.body;
    const { result_token } = await req;

    data = { ...data, created_by: result_token?.unique_id || "52c4608c2f126708211b9e0a60eaf050" };

    const permissionPic = await new ServiceApprovalPermissionPic(data);

    const upsert = await ps.$transaction(async (tx) => {
      return await permissionPic.upsert(tx);
    });

    await BaseResponse(res, 201, req.result_token, upsert.message);
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message,
    });
  }
});

// read
ApprovalPermissionPicControllers.get(`/approval-permission-pic-read/:uid?`, VerifyToken(), async (req, res) => {
  try {
    const { uid } = await req.params;
    const { page = 1, limit = 10 } = req.query;
    const filter = req.body;

    const data = {
      unique_id: uid,
      page,
      limit,
      filter,
    };

    var result;
    const ApprovePic = await new ServiceApprovalPermissionPic(data);

    if (uid) {
      const find = await ApprovePic.get();

      if (!find) {
        return await BaseResponse(res, 404, req.result_token, result, "data tidak ditemukan", false);

        return;
      }

      result = find;
    } else {
      const find = await ApprovePic.getAll();
      result = find;
    }

    await BaseResponse(res, 200, req.result_token, result);
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message,
    });
  }
});

// delete
ApprovalPermissionPicControllers.post(`/approval-permission-pic-delete`, VerifyToken(), async (req, res) => {
  try {
    var data = await req.body;
    const { result_token } = await req;

    const upsert = await ps.$transaction(async (tx) => {
      for (const e of data) {
        const hapusData = { unique_id: e, created_by: result_token?.unique_id };
        const hapus = await HelperDelete(tx, "approval_permission_pic", hapusData);
      }
    });

    await BaseResponse(res, 201, req.result_token, false, "berhasil delete");
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message,
    });
  }
});

export default ApprovalPermissionPicControllers;
