import express from "express";
import { VerifyToken } from "../libs/jwt";
import ps from "../models/PrismaModel";
import { ServicePricetagCondition } from "../services/PricetagCondition";

const PricetagConditionControllers = express.Router();

// create
PricetagConditionControllers.post(`/pricetag-condition-create`, VerifyToken(), async (req, res) => {
  try {
    var data = await req.body;

    const PricetagCondition = await new ServicePricetagCondition(data);
    const upsert = await ps.$transaction(async (tx) => {
      return await PricetagCondition.upsert(tx);
    });

    res.status(201).json({
      success: true,
      message: "berhasil",
      data: upsert.message,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message,
    });
  }
});

// read
PricetagConditionControllers.get(`/pricetag-condition-read/:uid?`, VerifyToken(), async (req, res) => {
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

    var result;
    const PricetagCondition = await new ServicePricetagCondition(data);

    if (uid) {
      const find = await PricetagCondition.get();

      if (!find) {
        res.status(200).json({
          success: false,
          message: "data tidak ditemukan",
        });
        return;
      }

      result = find;
    } else {
      const find = await PricetagCondition.getAll();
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
      error: error.message,
    });
  }
});

// delete
PricetagConditionControllers.post(`/pricetag-condition-delete`, VerifyToken(), async (req, res) => {
  try {
    const data = await req.body;

    for (const uid of data) {
      const PricetagCondition = await new ServicePricetagCondition({ unique_id: uid });

      const hapus = await PricetagCondition.delete();
    }

    res.status(200).json({
      success: true,
      message: "berhasil delete",
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message,
    });
  }
});

export default PricetagConditionControllers;
