import express from "express";
import BrandsModel from "../models/BrandsModel";
import { VerifyToken } from "../libs/jwt";
import { ServiceApprovalPermissionPic } from "../services/ApprovalPermissionPic";
import ps from "../models/PrismaModel";

const ApprovalPermissionPicControllers = express.Router();

const model = BrandsModel;

// create
ApprovalPermissionPicControllers.post(`/approval-permission-pic-create`, VerifyToken(), async (req, res) => {
  try {
    var data = await req.body;
    const { result_token } = await req;

    // data = { ...data, created_by: result_token?.unique_id || "52c4608c2f126708211b9e0a60eaf050" };

    const permissionPic = await new ServiceApprovalPermissionPic(data);

    const upsert = await ps.$transaction(async (tx) => {
      return await permissionPic.upsert(tx);
    });

    res.status(201).json({
      success: true,
      message: "berhasil",
      data: upsert.message,
    });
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
        res.status(200).json({
          success: false,
          message: "data tidak ditemukan",
        });
        return;
      }

      result = find;
    } else {
      const find = await ApprovePic.getAll();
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

// delete
ApprovalPermissionPicControllers.post(`/approval-permission-pic-delete`, VerifyToken(), async (req, res) => {
  try {
    const data = await req.body;

    for (const uid of data) {
      const ApprovePic = await new ServiceApprovalPermissionPic({ unique_id: uid });

      const hapus = await ApprovePic.delete();
    }

    res.status(200).json({
      success: true,
      message: "berhasil delete",
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message,
    });
  }
});

export default ApprovalPermissionPicControllers;
