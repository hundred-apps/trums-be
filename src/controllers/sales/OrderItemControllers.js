import express from "express";
import { ServicesOrderItem } from "../../services/sales/OrderItem";
import { VerifyToken } from "../../libs/jwt";
import ProcessSync from "../../libs/ReadSync";
import ps from "../../models/PrismaModel";
import { BaseResponse } from "../../libs/BaseRespon";
import { HelperDelete } from "../../helper/HelperDelete";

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

    await BaseResponse(res, 201, req.result_token, upsert.message);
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
        await BaseResponse(res, 404, req.result_token, result, false);

        return;
      }

      // const sync = await ProcessSync("catalogue", find.catalogue_id, find.catalogue_version, find);

      result = find;
    } else {
      const find = await order_item.getAll();
      result = find;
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
OrderItemControllers.post(`/order-item-delete`, VerifyToken(), async (req, res) => {
  try {
    var data = await req.body;
    const { result_token } = await req;

    const upsert = await ps.$transaction(async (tx) => {
      for (const e of data) {
        const hapusData = { unique_id: e, created_by: result_token?.unique_id };
        const hapus = await HelperDelete(tx, "order_item", hapusData);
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

export default OrderItemControllers;
