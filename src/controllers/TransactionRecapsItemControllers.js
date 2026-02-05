import express from "express";
import { VerifyToken } from "../libs/jwt";
import { ServiceTransactionRecapsItems } from "../services/TransactionRecapsItem";
import ps from "../models/PrismaModel";
import { BaseResponse } from "../libs/BaseRespon";
import { HelperDelete } from "../helper/HelperDelete";

const TransactionRecapsItemControllers = express.Router();

// create
TransactionRecapsItemControllers.post(`/transaction-recaps-item-create`, VerifyToken(), async (req, res) => {
  try {
    var data = await req.body;

    const TransRecapsItem = await new ServiceTransactionRecapsItems(data);

    const upsert = await ps.$transaction(async (tx) => {
      return await TransRecapsItem.upsert(tx);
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
TransactionRecapsItemControllers.get(`/transaction-recaps-item-read/:uid?`, VerifyToken(), async (req, res) => {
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
    const TransRecapsItem = await new ServiceTransactionRecapsItems(data);

    if (uid) {
      const find = await TransRecapsItem.get();

      if (!find) {
        return await BaseResponse(res, 404, req.result_token, result, "data tidak ditemukan", false);

        return;
      }

      result = find;
    } else {
      const find = await TransRecapsItem.getAll();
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
TransactionRecapsItemControllers.post(`/transaction-recaps-item-delete`, VerifyToken(), async (req, res) => {
  try {
    var data = await req.body;
    const { result_token } = await req;

    const upsert = await ps.$transaction(async (tx) => {
      for (const e of data) {
        const hapusData = { unique_id: e, created_by: result_token?.unique_id };
        const hapus = await HelperDelete(tx, "transaction_recaps_item", hapusData);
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

export default TransactionRecapsItemControllers;
