import express from "express";
import { ServicesCanvassingVendor } from "../../services/scm/CanvassingVendor";
import { VerifyToken } from "../../libs/jwt";
import ps from "../../models/PrismaModel";

const CanvassingVendorControllers = express.Router();

// create
CanvassingVendorControllers.post(`/canvassing-vendor-create`, VerifyToken(), async (req, res) => {
  try {
    var data = await req.body;
    const { result_token } = await req;
    data = { ...data, created_by: result_token?.unique_id || "52c4608c2f126708211b9e0a60eaf050" };

    const CanvassingVendor = new ServicesCanvassingVendor(data);
    const upsert = await ps.$transaction(async (tx) => {
      return await CanvassingVendor.upsert(tx);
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
CanvassingVendorControllers.get(`/canvassing-vendor-read/:uid?`, VerifyToken(), async (req, res) => {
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

    const CanvassingVendor = new ServicesCanvassingVendor(data);
    var result;

    if (uid) {
      const find = await CanvassingVendor.get();

      if (!find) {
        res.status(404).json({
          success: false,
          message: "data tidak ditemukan",
        });
        return;
      }

      result = find;
    } else {
      const find = await CanvassingVendor.getAll();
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

// update many status
CanvassingVendorControllers.put(`/canvassing-vendor-update-status`, VerifyToken(), async (req, res) => {
  try {
    var data = await req.body;
    const { result_token } = await req;

    let result = [];
    for (const element of data.unique_id) {
      const DataUpdate = {
        unique_id: element,
        status: data.status,
        created_by: result_token?.unique_id,
      };

      const CanvassingVendor = new ServicesCanvassingVendor(DataUpdate);
      const upsert = await ps.$transaction(async (tx) => {
        return await CanvassingVendor.upsert(tx);
      });

      if (upsert.success) result.push(upsert.message);
    }

    res.status(201).json({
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
CanvassingVendorControllers.post(`/canvassing-vendor-delete`, VerifyToken(), async (req, res) => {
  try {
    const data = await req.body;

    for (const e of data) {
      const CanvassingVendor = new ServicesCanvassingVendor({ unique_id: e });

      const hapus = await CanvassingVendor.delete();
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

export default CanvassingVendorControllers;
