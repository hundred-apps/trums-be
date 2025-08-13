import express from "express";
import ps from "../../models/PrismaModel";
import { VerifyToken } from "../../libs/jwt";
import { ServiceTransactions } from "../../services/finance_management/Transactions";
import UploadFile from "../../libs/HandleUpload";

const TransactionsControllers = express.Router();

// create
TransactionsControllers.post(`/transaction-create`, VerifyToken(), UploadFile.any("files"), async (req, res) => {
  try {
    var data = await req.body;
    const files = await req.files;
    const { result_token } = await req;

    data = { ...data, created_by: result_token?.unique_id || "52c4608c2f126708211b9e0a60eaf050" };
    if (files && files.length > 0) data = { ...data, files: files };

    const transaction = await new ServiceTransactions(data);
    const upsert = await ps.$transaction(async (tx) => {
      return await transaction.upsert(tx);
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
        res.status(200).json({
          success: false,
          message: "data tidak ditemukan",
        });
        return;
      }

      result = find;
    } else {
      const find = await transaction.getAll();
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
TransactionsControllers.post(`/transaction-delete`, VerifyToken(), async (req, res) => {
  try {
    const data = await req.body;

    for (const uid of data) {
      const transaction = await new ServiceTransactions({ unique_id: uid });

      const hapus = await transaction.delete();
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

export default TransactionsControllers;
