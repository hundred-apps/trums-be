import express from "express";
import { ServicesOrders } from "../../services/sales/Orders";
import { VerifyToken } from "../../libs/jwt";
import ProcessSync from "../../libs/ReadSync";

const OrdersControllers = express.Router();

// create
OrdersControllers.post(`/orders-create`, VerifyToken(), async (req, res) => {
  try {
    var data = await req.body;
    const { result_token } = await req;
    data = { ...data, created_by: result_token?.unique_id || "52c4608c2f126708211b9e0a60eaf050" };

    const pricelist = new ServicesOrders(data);
    const upsert = await pricelist.upsert();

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
OrdersControllers.get(`/orders-read/:uid?`, VerifyToken(), async (req, res) => {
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

    const pricelist = new ServicesOrders(data);
    var result;

    if (uid) {
      const find = await pricelist.get();

      if (!find) {
        res.status(404).json({
          success: false,
          message: "data tidak ditemukan",
        });
        return;
      }

      for (const e of find.order_item) {
        const sync = await ProcessSync("catalogue", e.catalogue_id, e.catalogue_version, e);
      }

      result = find;
    } else {
      const find = await pricelist.getAll();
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
OrdersControllers.delete(`/orders-delete`, VerifyToken(), async (req, res) => {
  try {
    const data = await req.body;

    for (const uid of data) {
      const pricelist = new ServicesOrders({ unique_id: uid });

      const hapus = await pricelist.delete();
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

export default OrdersControllers;
