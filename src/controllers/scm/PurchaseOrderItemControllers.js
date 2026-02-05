import express from "express";
import { HandlePurchaseOrderItem } from "../../services/scm/PurchaseOrderItem";
import ps from "../../models/PrismaModel";
import { VerifyToken } from "../../libs/jwt";
import { BaseResponse } from "../../libs/BaseRespon";
import { HelperDelete } from "../../helper/HelperDelete";

const PurchaseOrderItemControllers = express.Router();

// create
PurchaseOrderItemControllers.post(`/po-item-create`, VerifyToken(), async (req, res) => {
  try {
    var data = await req.body;
    const { result_token } = await req;

    data = { ...data, created_by: result_token?.unique_id || "52c4608c2f126708211b9e0a60eaf050" };

    const poItem = new HandlePurchaseOrderItem(data);

    const upsert = await ps.$transaction(async (tx) => {
      return await poItem.upsert(tx);
    });

    if (!upsert.success) {
      return res.status(500).json({
        success: false,
        message: upsert.message,
      });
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
PurchaseOrderItemControllers.get(`/po-item-read/:uid?`, VerifyToken(), async (req, res) => {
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

    const find = new HandlePurchaseOrderItem(data);

    var result;

    if (uid) {
      result = await find.get();

      if (!result) {
        return await BaseResponse(res, 404, req.result_token, false, "Data tidak ditemukan", false);
      }

      result = result;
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

// delete
PurchaseOrderItemControllers.post(`/po-item-delete`, VerifyToken(), async (req, res) => {
  try {
    var data = await req.body;
    const { result_token } = await req;

    const upsert = await ps.$transaction(async (tx) => {
      for (const e of data) {
        const hapusData = { unique_id: e, created_by: result_token?.unique_id };
        const hapus = await HelperDelete(tx, "purchase_order_item", hapusData);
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

export default PurchaseOrderItemControllers;
