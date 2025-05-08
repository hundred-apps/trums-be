import express from "express";
import { VerifyToken } from "../../libs/jwt";
import ps from "../../models/PrismaModel";
import { ServicesPricelistPromo } from "../../services/sales/PricelistPromo";

const PricelistPromoControllers = express.Router();

// create
PricelistPromoControllers.post(`/pricelist-promo-create`, VerifyToken(), async (req, res) => {
  try {
    var data = await req.body;
    const { result_token } = await req;
    data = { ...data, created_by: result_token?.unique_id || "52c4608c2f126708211b9e0a60eaf050" };

    const pricelistPromo = new ServicesPricelistPromo(data);
    const upsert = await ps.$transaction(async (tx) => {
      return await pricelistPromo.upsert(tx);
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
PricelistPromoControllers.get(`/pricelist-promo-read/:uid?`, VerifyToken(), async (req, res) => {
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

    const pricelistPromo = new ServicesPricelistPromo(data);
    var result;

    if (uid) {
      const find = await pricelistPromo.get();

      if (!find) {
        res.status(404).json({
          success: false,
          message: "data tidak ditemukan",
        });
        return;
      }

      result = find;
    } else {
      const find = await pricelistPromo.getAll();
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
PricelistPromoControllers.post(`/pricelist-promo-delete`, VerifyToken(), async (req, res) => {
  try {
    const data = await req.body;

    for (const uid of data) {
      const pricelistPromo = new ServicesPricelistPromo({ unique_id: uid });

      const hapus = await pricelistPromo.delete();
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

export default PricelistPromoControllers;
