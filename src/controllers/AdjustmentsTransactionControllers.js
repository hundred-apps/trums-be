import express from "express";
import { ServiceCompanies } from "../services/Companies";
import CompaniesModel from "../models/CompaniesModel";
import { VerifyToken } from "../libs/jwt";
import { ServiceAdjustmentsTransaction } from "../services/AdjustmentsTransaction";
import { BaseResponse } from "../libs/BaseRespon";
import ps from "../models/PrismaModel";
import { HelperDelete } from "../helper/HelperDelete";

const AdjustmentsTransactionControllers = express.Router();

const model = CompaniesModel;

// create
AdjustmentsTransactionControllers.post(`/adjustments-transaction-create`, VerifyToken(), async (req, res) => {
  try {
    var data = await req.body;
    const { result_token } = await req;

    data = { ...data, created_by: result_token?.unique_id || "52c4608c2f126708211b9e0a60eaf050" };

    const AMTransaction = await new ServiceAdjustmentsTransaction(data);

    const upsert = await ps.$transaction(async (tx) => {
      return await AMTransaction.upsert(tx);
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
AdjustmentsTransactionControllers.get(`/adjustments-transaction-read/:uid?`, VerifyToken(), async (req, res) => {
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
    const AMTransaction = await new ServiceAdjustmentsTransaction(data);

    if (uid) {
      const find = await AMTransaction.get();

      if (!find) {
        return await BaseResponse(res, 404, req.result_token, result, "data tidak ditemukan", false);

        return;
      }

      result = find;
    } else {
      const find = await AMTransaction.getAll();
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
AdjustmentsTransactionControllers.post(`/adjustments-transaction-delete`, VerifyToken(), async (req, res) => {
  try {
    var data = await req.body;
    const { result_token } = await req;

    const upsert = await ps.$transaction(async (tx) => {
      for (const e of data) {
        const hapusData = { unique_id: e, created_by: result_token?.unique_id };
        const hapus = await HelperDelete(tx, "adjustments_transaction", hapusData);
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

export default AdjustmentsTransactionControllers;
