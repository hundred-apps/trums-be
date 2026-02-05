import express from "express";
import { ServiceCompanies } from "../services/Companies";
import CompaniesModel from "../models/CompaniesModel";
import { VerifyToken } from "../libs/jwt";
import { ServiceAdjustmentsTransaction } from "../services/AdjustmentsTransaction";
import { ServiceRefrenceTransaction } from "../services/RefrenceTransaction";
import ps from "../models/PrismaModel";
import { BaseResponse } from "../libs/BaseRespon";
import { HelperDelete } from "../helper/HelperDelete";

const ReferenceTransactionControllers = express.Router();

const model = CompaniesModel;

// create
ReferenceTransactionControllers.post(`/reference-transaction-create`, VerifyToken(), async (req, res) => {
  try {
    var data = await req.body;
    const { result_token } = await req;

    data = { ...data, created_by: result_token?.unique_id || "52c4608c2f126708211b9e0a60eaf050" };

    const RfTransaction = await new ServiceRefrenceTransaction(data);
    const upsert = await ps.$transaction(async (tx) => {
      return await RfTransaction.upsert(tx);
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
ReferenceTransactionControllers.get(`/reference-transaction-read/:uid?`, VerifyToken(), async (req, res) => {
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
    const RfTransaction = await new ServiceRefrenceTransaction(data);

    if (uid) {
      const find = await RfTransaction.get();

      if (!find) {
        return await BaseResponse(res, 404, req.result_token, result, "data tidak ditemukan", false);

        return;
      }

      result = find;
    } else {
      const find = await RfTransaction.getAll();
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
ReferenceTransactionControllers.post(`/reference-transaction-delete`, VerifyToken(), async (req, res) => {
  try {
    var data = await req.body;
    const { result_token } = await req;

    const upsert = await ps.$transaction(async (tx) => {
      for (const e of data) {
        const hapusData = { unique_id: e, created_by: result_token?.unique_id };
        const hapus = await HelperDelete(tx, "reference_transaction_adjustment", hapusData);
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

export default ReferenceTransactionControllers;
