import express from "express";
import { ServicesOrderItem } from "../../services/sales/OrderItem";
import { VerifyToken } from "../../libs/jwt";
import ProcessSync from "../../libs/ReadSync";
import ps from "../../models/PrismaModel";

const OrderItemControllers = express.Router();

// create
OrderItemControllers.post(`/order-item-create`, VerifyToken(), async (req, res) => {
  try {
    var data = await req.body;
    const { result_token } = await req;
    data = { ...data, created_by: result_token?.unique_id || "52c4608c2f126708211b9e0a60eaf050" };

    const order_item = new ServicesOrderItem(data);
    const upsert = await ps.$transaction(async (tx) => {
      return await order_item.upsert(tx);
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
OrderItemControllers.get(`/order-item-read/:uid?`, VerifyToken(), async (req, res) => {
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

    const order_item = new ServicesOrderItem(data);
    var result;

    if (uid) {
      const find = await order_item.get();

      if (!find) {
        res.status(404).json({
          success: false,
          message: "data tidak ditemukan",
        });
        return;
      }

      const sync = await ProcessSync("catalogue", find.catalogue_id, find.catalogue_version, find);

      result = find;
    } else {
      const find = await order_item.getAll();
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

// delete
OrderItemControllers.post(`/order-item-delete`, VerifyToken(), async (req, res) => {
  try {
    const data = await req.body;

    for (const uid of data) {
      const order_item = new ServicesOrderItem({ unique_id: uid });

      const hapus = await order_item.delete();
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

export default OrderItemControllers;
