import express from "express";
import { VerifyToken } from "../libs/jwt";
import ps from "../models/PrismaModel";
import { ServicePricetagVariable } from "../services/PricetagVariable";
import { BaseResponse } from "../libs/BaseRespon";
import { HelperDelete } from "../helper/HelperDelete";

const PricetagVariableControllers = express.Router();

// create
PricetagVariableControllers.post(`/pricetag-variable-create`, VerifyToken(), async (req, res) => {
  try {
    var data = await req.body;

    const PricetagVariable = await new ServicePricetagVariable(data);
    const upsert = await ps.$transaction(async (tx) => {
      return await PricetagVariable.upsert(tx);
    });

    await BaseResponse(res, 201, req.result_token, upsert.message);
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message,
    });
  }
});

// read
PricetagVariableControllers.get(`/pricetag-variable-read/:uid?`, VerifyToken(), async (req, res) => {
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
    const PricetagVariable = await new ServicePricetagVariable(data);

    if (uid) {
      const find = await PricetagVariable.get();

      if (!find) {
        return await BaseResponse(res, 404, req.result_token, result, "data tidak ditemukan", false);

        return;
      }

      result = find;
    } else {
      const find = await PricetagVariable.getAll();
      result = find;
    }

    await BaseResponse(res, 200, req.result_token, result);
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message,
    });
  }
});

// delete
PricetagVariableControllers.post(`/pricetag-variable-delete`, VerifyToken(), async (req, res) => {
  try {
    var data = await req.body;
    const { result_token } = await req;

    const upsert = await ps.$transaction(async (tx) => {
      for (const e of data) {
        const hapusData = { unique_id: e, created_by: result_token?.unique_id };
        const hapus = await HelperDelete(tx, "pricetag_variable", hapusData);
      }
    });

    await BaseResponse(res, 201, req.result_token, false, "berhasil delete");
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message,
    });
  }
});

export default PricetagVariableControllers;
