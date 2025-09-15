import express from "express";
import { HandlePurchaseOrder } from "../services/scm/PurchaseOrder";
import { VerifyToken } from "../libs/jwt";
import ProcessSync from "../libs/ReadSync";
import UploadFile from "../libs/HandleUpload";

const PurchaseOrderControllers = express.Router();

// create
PurchaseOrderControllers.post(`/purchase-order-create`, VerifyToken(), UploadFile.any("files"), async (req, res) => {
  try {
    var data = await req.body;
    const files = await req.files;
    const { result_token } = await req;

    data = { ...data, created_by: result_token?.unique_id || "52c4608c2f126708211b9e0a60eaf050" };
    if (files && files.length > 0) data = { ...data, files: files };

    const model = new HandlePurchaseOrder(data);

    const upsert = await model.upsert();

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
});

// read
PurchaseOrderControllers.get(`/purchase-order-read/:uid?`, VerifyToken(), async (req, res) => {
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

    const find = new HandlePurchaseOrder(data);

    var result;

    if (uid) {
      result = await find.read_by_unique_id();

      if (!result.success) {
        return res.status(404).json({
          success: false,
          message: result.message,
        });
      }

      for (const e of result.message.purchase_order_item) {
        const sync = await ProcessSync("catalogue", e.catalogue_id, e.catalogue_version, e);
      }

      result = result.message;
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

// read sync
PurchaseOrderControllers.get(`/purchase-order-read-sync/:uid?`, VerifyToken(), async (req, res) => {
  try {
    const { uid } = await req.params;
    const { page = 1, limit = 10 } = req.query;
    const filter = req.body;

    if (parseInt(limit) > 100) {
      return res.status(403).json({
        success: false,
        message: "max limit 100",
      });
    }

    const data = {
      unique_id: uid,
      page,
      limit,
      filter,
    };

    const find = new HandlePurchaseOrder(data);

    const result = await find.readSync();

    if (!result.success) {
      return res.status(404).json({
        success: false,
        message: result.message,
      });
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
PurchaseOrderControllers.post(`/purchase-order-delete`, VerifyToken(), async (req, res) => {
  try {
    const data = await req.body;

    for (const uid of data) {
      const po = await new HandlePurchaseOrder({ unique_id: uid });

      const hapus = await po.delete();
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

export default PurchaseOrderControllers;
