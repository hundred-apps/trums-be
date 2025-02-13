import express from "express";
import { HandlePurchaseOrderItem } from "../../services/scm/PurchaseOrderItem";
import ps from "../../models/PrismaModel";
import { VerifyToken } from "../../libs/jwt";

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
PurchaseOrderItemControllers.delete(`/po-item-delete`, VerifyToken(), async (req, res) => {
  try {
    const data = await req.body;

    for (const uid of data) {
      const po = await new HandlePurchaseOrderItem({ unique_id: uid });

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

export default PurchaseOrderItemControllers;
