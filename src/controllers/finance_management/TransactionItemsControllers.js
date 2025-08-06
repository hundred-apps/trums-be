import express from "express";
import ProcessSync from "../../libs/ReadSync";
import ps from "../../models/PrismaModel";
import { ServiceTransactionItems } from "../../services/finance_management/TransactionItems";
import { VerifyToken } from "../../libs/jwt";

const TransactionItemsControllers = express.Router();

// create
TransactionItemsControllers.post(`/transaction-items-create`, VerifyToken(), async (req, res) => {
  try {
    var data = await req.body;
    const { result_token } = await req;

    data = { ...data, created_by: result_token?.unique_id || "52c4608c2f126708211b9e0a60eaf050" };

    const transaction_items = await new ServiceTransactionItems(data);
    const upsert = await ps.$transaction(async (tx) => {
      return await transaction_items.upsert(tx);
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
        res.status(200).json({
          success: false,
          message: "data tidak ditemukan",
        });
        return;
      }

      result = find;
    } else {
      const find = await transaction_items.getAll();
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
TransactionItemsControllers.post(`/transaction-items-delete`, VerifyToken(), async (req, res) => {
  try {
    const data = await req.body;

    for (const uid of data) {
      const transactionItem = await new ServiceTransactionItems({ unique_id: uid });

      const hapus = await transactionItem.delete();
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

export default TransactionItemsControllers;
