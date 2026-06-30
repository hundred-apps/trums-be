import express from "express";
import { VerifyToken } from "../libs/jwt";
import UploadFile from "../libs/HandleUpload";
import { uploadFiles } from "../libs/UploadFiles";
import ps from "../models/PrismaModel";
import { BaseResponse } from "../libs/BaseRespon";
import { HelperDelete } from "../helper/HelperDelete";
import { ServiceAccountRole } from "../services/AccountRoles";
import { ServiceTransactionItemReference } from "../services/TransactionItemReference";

const TransactionItemReferenceControllers = express.Router();

// create
TransactionItemReferenceControllers.post(`/transaction-item-reference-create`, VerifyToken(), async (req, res) => {
  try {
    var data = await req.body;
    const { result_token } = await req;

    data = { ...data, created_by: result_token?.unique_id || "52c4608c2f126708211b9e0a60eaf050" };

    const TrxItemReference = await new ServiceTransactionItemReference(data);

    const upsert = await ps.$transaction(async (tx) => {
      return await TrxItemReference.upsert(tx);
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
TransactionItemReferenceControllers.get(`/transaction-item-reference-read/:uid?`, VerifyToken(), async (req, res) => {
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
    const TrxItemReference = await new ServiceTransactionItemReference(data);

    if (uid) {
      const find = await TrxItemReference.get();

      if (!find) {
        return await BaseResponse(res, 404, req.result_token, result, "data tidak ditemukan", false);
      }

      result = find;
    } else {
      const find = await TrxItemReference.getAll();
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
TransactionItemReferenceControllers.post(`/transaction-item-reference-delete`, VerifyToken(), async (req, res) => {
  try {
    var data = await req.body;
    const { result_token } = await req;

    const upsert = await ps.$transaction(async (tx) => {
      for (const e of data) {
        const hapusData = { unique_id: e, created_by: result_token?.unique_id };
        const hapus = await HelperDelete(tx, "transaction_item_reference", hapusData);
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

export default TransactionItemReferenceControllers;
