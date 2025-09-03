import express from "express";
import { ServicePurchaseRequest } from "../../services/scm/PurchaseRequest";
import { VerifyToken } from "../../libs/jwt";
import ps from "../../models/PrismaModel";
import UploadFile from "../../libs/HandleUpload";

const PurchaseRequestControllers = express.Router();

// create
PurchaseRequestControllers.post(
  `/purchase-request-create`,
  VerifyToken(),
  UploadFile.any("files"),
  async (req, res) => {
    try {
      var data = await req.body;
      const { result_token } = await req;
      const files = await req.files;
      data = { ...data, created_by: result_token?.unique_id || "52c4608c2f126708211b9e0a60eaf050" };
      if (files && files.length > 0) data = { ...data, files: files };

      const pr = new ServicePurchaseRequest(data);
      const upsert = await ps.$transaction(async (tx) => {
        return await pr.upsert(tx);
      });

      if (!upsert.success) {
        return res.status(500).json({
          success: false,
          message: upsert.message,
        });
      }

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
  }
);

// read
PurchaseRequestControllers.get(`/purchase-request-read/:uid?`, VerifyToken(), async (req, res) => {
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

    const find = new ServicePurchaseRequest(data);

    var result;

    if (uid) {
      result = await find.get();

      if (!result) {
        return res.status(404).json({
          success: false,
          message: "data tidak ditemukan",
        });
      }

      result = result;
    } else {
      result = await find.getAll();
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

// delete
PurchaseRequestControllers.post(`/purchase-request-delete`, VerifyToken(), async (req, res) => {
  try {
    const data = await req.body;

    for (const uid of data) {
      const pr = await new ServicePurchaseRequest({ unique_id: uid });

      const hapus = await pr.delete();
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

export default PurchaseRequestControllers;
