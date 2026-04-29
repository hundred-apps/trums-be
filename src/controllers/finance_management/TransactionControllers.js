import express from "express";
import ps from "../../models/PrismaModel";
import { VerifyToken } from "../../libs/jwt";
import { ServiceTransactions } from "../../services/finance_management/Transactions";
import UploadFile from "../../libs/HandleUpload";
import { BaseResponse } from "../../libs/BaseRespon";
import { HelperDelete } from "../../helper/HelperDelete";
import { DeleteFiles } from "../../libs/DeleteFiles";

const TransactionsControllers = express.Router();

// create
TransactionsControllers.post(`/transaction-create`, UploadFile.any("files"), VerifyToken(), async (req, res) => {
  const files = req.files || [];

  let savedFiles = files;
  try {
    var data = await req.body;
    const { result_token } = await req;

    data = { ...data, created_by: result_token?.unique_id || "52c4608c2f126708211b9e0a60eaf050" };

    const rootFiles = []; // files[i]
    const itemFiles = {}; // { itemIdx: [files] }

    for (const f of files) {
      let m;

      // ===== ROOT FILES =====
      if (f.fieldname === "files") {
        const index = rootFiles.length;

        rootFiles.push({
          ...f,
          type: req.body.files?.[index]?.type || null,
        });

        continue;
      }

      m = f.fieldname.match(/^files\[(\d+)\]$/);
      if (m) {
        const index = Number(m[1]);

        rootFiles[index] = {
          ...f,
          type: req.body.files?.[index]?.type || null,
        };

        continue;
      }

      // ===== ITEM FILES =====
      // transaction_items[0][files]
      m = f.fieldname.match(/^transaction_items\[(\d+)\]\[files\]$/);
      if (m) {
        const itemIdx = Number(m[1]);
        const fileIdx = itemFiles[itemIdx]?.length ?? 0;

        (itemFiles[itemIdx] ??= []).push({
          ...f,
          type: req.body.transaction_items?.[itemIdx]?.files?.[fileIdx]?.type || null,
        });

        continue;
      }
    }

    data.files = rootFiles;

    data.transaction_items = (data.transaction_items || []).map((item, i) => ({
      ...item,
      files: itemFiles[i] || [],
    }));

    const transaction = await new ServiceTransactions(data);
    const upsert = await ps.$transaction(async (tx) => {
      return await transaction.upsert(tx);
    });

    await BaseResponse(res, 201, req.result_token, upsert.message);
  } catch (error) {
    if (savedFiles && savedFiles?.length >= 1) {
      for (const filePath of savedFiles) {
        await DeleteFiles(filePath.filename);
      }
    }

    res.status(500).json({
      success: false,
      error: error.message,
    });
  }
});

// read
TransactionsControllers.get(`/transaction-read/:uid?`, VerifyToken(), async (req, res) => {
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
    const transaction = await new ServiceTransactions(data);

    if (uid) {
      const find = await transaction.get();

      if (!find) {
        return await BaseResponse(res, 404, req.result_token, result, "data tidak ditemukan", false);

        return;
      }

      result = find;
    } else {
      const find = await transaction.getAll();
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
TransactionsControllers.post(`/transaction-delete`, VerifyToken(), async (req, res) => {
  try {
    var data = await req.body;
    const { result_token } = await req;

    const upsert = await ps.$transaction(async (tx) => {
      for (const e of data) {
        const hapusData = { unique_id: e, created_by: result_token?.unique_id };
        const hapus = await HelperDelete(tx, "transactions", hapusData, true);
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

export default TransactionsControllers;
