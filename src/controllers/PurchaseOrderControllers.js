import express from "express";
import { HandlePurchaseOrder } from "../services/scm/PurchaseOrder";
import { VerifyToken } from "../libs/jwt";
import ProcessSync from "../libs/ReadSync";
import UploadFile from "../libs/HandleUpload";
import { BaseResponse } from "../libs/BaseRespon";
import PurchaseOrder from "../models/PurchaseOrderModel";
import { HelperDelete } from "../helper/HelperDelete";
import ps from "../models/PrismaModel";
import { SendNotif } from "../libs/handleNotification";

const PurchaseOrderControllers = express.Router();

// create
PurchaseOrderControllers.post(`/purchase-order-create`, UploadFile.any("files"), VerifyToken(), async (req, res) => {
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

    const Notif = await SendNotif({
      title: { id: "Purchase Order", en: "Purchase Order" },
      body: {
        id: upsert.action === "update" ? "Pesanan berhasil diubah" : "Pesanan berhasil dibuat",
        en: upsert.action === "update" ? "Order successfully edited" : "Order successfully created",
      },
      payload: upsert,
      sending: result_token,
    });

    if (!Notif.success) {
      throw new Error(`error notification  ${Notif.message}`);
    }

    await BaseResponse(res, 201, req.result_token, upsert.message);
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
        return await BaseResponse(res, 404, req.result_token, false, "Data tidak ditemukan", false);
      }

      // for (const e of result.message.purchase_order_item) {
      //   const sync = await ProcessSync("catalogue", e.catalogue_id, e.catalogue_version, e);
      // }

      result = result.message;
    } else {
      result = await find.getAll();
    }

    await BaseResponse(res, 200, req.result_token, result);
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
      return await BaseResponse(res, 403, req.result_token, false, "max limit 100", false);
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
      return await BaseResponse(res, 404, req.result_token, false, "Data tidak ditemukan", false);
    }

    await BaseResponse(res, 200, req.result_token, result);
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
});

// total pembelian dan penjualan po
PurchaseOrderControllers.get(`/purchase-orders-summary`, VerifyToken(), async (req, res) => {
  try {
    const data = await PurchaseOrder.groupBy({
      by: ["type"],
      where: {
        status: "done",
        type: {
          in: ["po", "so"],
        },
      },
      _sum: {
        total_price: true,
      },
    });

    let pembelian = 0;
    let penjualan = 0;

    for (const row of data) {
      if (row.type === "po") pembelian = row._sum.total_price ?? 0;
      if (row.type === "so") penjualan = row._sum.total_price ?? 0;
    }

    const result = { pembelian, penjualan };

    await BaseResponse(res, 200, req.result_token, result);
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
    var data = await req.body;
    const { result_token } = await req;

    const upsert = await ps.$transaction(async (tx) => {
      for (const e of data) {
        const hapusData = { unique_id: e, created_by: result_token?.unique_id };
        const hapus = await HelperDelete(tx, "purchase_order", hapusData, true);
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

export default PurchaseOrderControllers;
