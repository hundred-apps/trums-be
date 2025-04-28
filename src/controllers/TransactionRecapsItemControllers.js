import express from "express";
import { VerifyToken } from "../libs/jwt";
import { ServiceTransactionRecaps } from "../services/TransactionRecaps";
import { ServiceTransactionRecapsItems } from "../services/TransactionRecapsItem";
import ps from "../models/PrismaModel";

const TransactionRecapsItemControllers = express.Router();

// create
TransactionRecapsItemControllers.post(`/transaction-recaps-item-create`, VerifyToken(), async (req, res) => {
  try {
    var data = await req.body;

    const TransRecapsItem = await new ServiceTransactionRecapsItems(data);

    const upsert = await ps.$transaction(async (tx) => {
      return await TransRecapsItem.upsert(tx);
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
TransactionRecapsItemControllers.get(`/transaction-recaps-item -read/:uid?`, VerifyToken(), async (req, res) => {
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
        res.status(200).json({
          success: false,
          message: "data tidak ditemukan",
        });
        return;
      }

      result = find;
    } else {
      const find = await TransRecapsItem.getAll();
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
TransactionRecapsItemControllers.post(`/transaction-recaps-item-delete`, VerifyToken(), async (req, res) => {
  try {
    const data = await req.body;

    for (const uid of data) {
      const TransRecapsItem = await new ServiceTransactionRecapsItems({ unique_id: uid });

      const hapus = await TransRecapsItem.delete();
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

export default TransactionRecapsItemControllers;
