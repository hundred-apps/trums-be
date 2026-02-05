import express from "express";
import { VerifyToken } from "../../libs/jwt";
import ps from "../../models/PrismaModel";
import { ServicesPricelistPromo } from "../../services/sales/PricelistPromo";
import { BaseResponse } from "../../libs/BaseRespon";
import { HelperDelete } from "../../helper/HelperDelete";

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

    await BaseResponse(res, 201, req.result_token, upsert.message);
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
        await BaseResponse(res, 404, req.result_token, result, false);

        return;
      }

      result = find;
    } else {
      const find = await pricelistPromo.getAll();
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
PricelistPromoControllers.post(`/pricelist-promo-delete`, VerifyToken(), async (req, res) => {
  try {
    var data = await req.body;
    const { result_token } = await req;

    const upsert = await ps.$transaction(async (tx) => {
      for (const e of data) {
        const hapusData = { unique_id: e, created_by: result_token?.unique_id };
        const hapus = await HelperDelete(tx, "pricelist_promo", hapusData);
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

export default PricelistPromoControllers;
