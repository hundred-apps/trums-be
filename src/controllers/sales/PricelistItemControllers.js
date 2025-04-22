import express from "express";
import { VerifyToken } from "../../libs/jwt";
import { ServicePricelistItem } from "../../services/sales/PricelistItem";
import ps from "../../models/PrismaModel";

const PricelistItemControllers = express.Router();

// create
PricelistItemControllers.post(`/pricelist-item-create`, VerifyToken(), async (req, res) => {
  try {
    var data = await req.body;
    const { result_token } = await req;
    data = { ...data, created_by: result_token?.unique_id || "52c4608c2f126708211b9e0a60eaf050" };

    const pricelistItem = new ServicePricelistItem(data);
    const upsert = await ps.$transaction(async (tx) => {
      return await pricelistItem.upsert(tx);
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
PricelistItemControllers.get(`/pricelist-item-read/:uid?`, VerifyToken(), async (req, res) => {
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

    const pricelistItem = new ServicePricelistItem(data);
    var result;

    if (uid) {
      const find = await pricelistItem.get();

      if (!find) {
        res.status(404).json({
          success: false,
          message: "data tidak ditemukan",
        });
        return;
      }

      result = find;
    } else {
      const find = await pricelistItem.getAll();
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
PricelistItemControllers.post(`/pricelist-item-delete`, VerifyToken(), async (req, res) => {
  try {
    const data = await req.body;

    for (const uid of data) {
      const pricelistItem = new ServicePricelistItem({ unique_id: uid });

      const hapus = await pricelistItem.delete();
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

export default PricelistItemControllers;
