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
import { DeleteFiles } from "../libs/DeleteFiles";
import { syncToElastic } from "../helper/SycnElasticSearch";
import { sendWhatsappNotification } from "../libs/SendNotificationWhatsapp";

const PurchaseOrderControllers = express.Router();

// create
PurchaseOrderControllers.post(`/purchase-order-create`, UploadFile.any("files"), VerifyToken(), async (req, res) => {
  const files = req.files || [];

  let savedFiles = files;
  try {
    var data = await req.body;
    const files = await req.files;
    const { result_token } = await req;

    data = { ...data, created_by: result_token?.unique_id || "52c4608c2f126708211b9e0a60eaf050" };

    const rootFiles = []; // files[i]
    // const itemFiles = []; // files[i]
    for (const f of files) {
      let m;

      if (f.fieldname === "files") {
        rootFiles.push(f);
        continue;
      }

      m = f.fieldname.match(/^files\[(\d+)\]$/);
      if (m) {
        rootFiles.push(f);
        continue;
      }

      // ✅ inspection_item[i][files]
      // m = f.fieldname.match(/^inspection_item\[(\d+)\]\[files\]$/);
      // if (m) {
      //   (itemFiles[m[1]] ??= []).push(f);

      //   continue;
      // }
    }

    data.files = rootFiles;

    const model = new HandlePurchaseOrder(data);

    const upsert = await model.upsert();

    if (!upsert.success) {
      return res.status(500).json({
        success: false,
        message: upsert.message,
      });
    }

    // const Notif = await SendNotif({
    //   title: { id: "Purchase Order", en: "Purchase Order" },
    //   body: {
    //     id: upsert.action === "update" ? "PO diubah" : "PO dibuat",
    //     en: upsert.action === "update" ? "PO edited" : "PO created",
    //   },
    //   payload: upsert,
    //   sending: result_token,
    // });

    // if (!Notif.success) {
    //   throw new Error(`error notification  ${Notif.message}`);
    // }

    if (upsert.success && upsert.notification) {
      upsert.message.requester = data.created_by;

      void sendWhatsappNotification("create_do", upsert.message);
    }

    void syncToElastic("purchase_order", "update", upsert.message, {
      relatedItems: "purchase_order_item",
    });

    await BaseResponse(res, 201, req.result_token, upsert.message);
  } catch (error) {
    if (savedFiles && savedFiles?.length >= 1) {
      for (const filePath of savedFiles) {
        await DeleteFiles(filePath.filename);
      }
    }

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
    const { start_date, end_date } = req.query;

    const createdAtFilter = {};

    if (start_date) {
      createdAtFilter.gte = Number(start_date);
    }

    if (end_date) {
      createdAtFilter.lte = Number(end_date);
    }

    const data = await PurchaseOrder.groupBy({
      by: ["type"],
      where: {
        status: "done",
        type: {
          in: ["po", "so"],
        },
        ...(Object.keys(createdAtFilter).length > 0 && {
          created_at: createdAtFilter,
        }),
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
        const hapus = await HelperDelete(tx, "purchase_order", hapusData, ["purchase_order_item"]);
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
