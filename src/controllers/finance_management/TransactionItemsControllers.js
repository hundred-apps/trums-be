import express from "express";
import ps from "../../models/PrismaModel";
import { ServiceTransactionItems } from "../../services/finance_management/TransactionItems";
import { VerifyToken } from "../../libs/jwt";
import { BaseResponse } from "../../libs/BaseRespon";
import { HelperDelete } from "../../helper/HelperDelete";
import { DeleteFiles } from "../../libs/DeleteFiles";
import UploadFile from "../../libs/HandleUpload";

const TransactionItemsControllers = express.Router();

// create
TransactionItemsControllers.post(
  `/transaction-items-create`,
  UploadFile.any("files"),
  VerifyToken(),
  async (req, res) => {
    const files = req.files || [];
    let savedFiles = files;

    try {
      var data = await req.body;
      const { result_token } = await req;

      data = { ...data, created_by: result_token?.unique_id || "52c4608c2f126708211b9e0a60eaf050" };

      const rootFiles = []; // files[i]

      for (const f of files) {
        let m;

        // files (tanpa index) → anggap index 0
        if (f.fieldname === "files") {
          const index = rootFiles.length;

          rootFiles.push({
            ...f,
            type: req.body.files?.[index]?.type || null,
          });

          continue;
        }

        // files[0], files[1], dst
        m = f.fieldname.match(/^files\[(\d+)\]$/);
        if (m) {
          const index = Number(m[1]);

          rootFiles[index] = {
            ...f,
            type: req.body.files?.[index]?.type || null,
          };

          continue;
        }
      }

      data.files = rootFiles;

      const transaction_items = await new ServiceTransactionItems(data);
      const upsert = await ps.$transaction(async (tx) => {
        return await transaction_items.upsert(tx);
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
  },
);

// read
TransactionItemsControllers.get(`/transaction-items-read/:uid?`, VerifyToken(), async (req, res) => {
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
    const transaction_items = await new ServiceTransactionItems(data);

    if (uid) {
      const find = await transaction_items.get();

      if (!find) {
        return await BaseResponse(res, 404, req.result_token, result, "data tidak ditemukan", false);

        return;
      }

      result = find;
    } else {
      const find = await transaction_items.getAll();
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
TransactionItemsControllers.post(`/transaction-items-delete`, VerifyToken(), async (req, res) => {
  try {
    var data = await req.body;
    const { result_token } = await req;

    const upsert = await ps.$transaction(async (tx) => {
      for (const e of data) {
        const hapusData = { unique_id: e, created_by: result_token?.unique_id };
        const hapus = await HelperDelete(tx, "transaction_items", hapusData);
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

export default TransactionItemsControllers;
