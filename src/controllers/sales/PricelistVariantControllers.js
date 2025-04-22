import express from "express";
import { ServicesPricelistVariant } from "../../services/sales/PricelistVariant";
import { VerifyToken } from "../../libs/jwt";
import ps from "../../models/PrismaModel";

const PricelistVariantControllers = express.Router();

// create
PricelistVariantControllers.post(`/pricelist-variant-create`, VerifyToken(), async (req, res) => {
  try {
    var data = await req.body;
    const { result_token } = await req;
    data = { ...data, created_by: result_token?.unique_id || "52c4608c2f126708211b9e0a60eaf050" };

    const pricelist_variant = new ServicesPricelistVariant(data);
    const upsert = await ps.$transaction(async (tx) => {
      return await pricelist_variant.upsert(tx);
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
PricelistVariantControllers.get(`/pricelist-variant-read/:uid?`, VerifyToken(), async (req, res) => {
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

    const pricelist_variant = new ServicesPricelistVariant(data);
    var result;

    if (uid) {
      const find = await pricelist_variant.get();

      if (!find) {
        res.status(404).json({
          success: false,
          message: "data tidak ditemukan",
        });
        return;
      }

      result = find;
    } else {
      const find = await pricelist_variant.getAll();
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
PricelistVariantControllers.post(`/pricelist-variant-delete`, VerifyToken(), async (req, res) => {
  try {
    const data = await req.body;

    for (const uid of data) {
      const pricelist_variant = new ServicesPricelistVariant({ unique_id: uid });

      const hapus = await pricelist_variant.delete();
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

export default PricelistVariantControllers;
