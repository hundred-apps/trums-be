import express from "express";
import { VerifyToken } from "../libs/jwt";
import { ServiceTransactionRecaps } from "../services/TransactionRecaps";
import ps from "../models/PrismaModel";

const TransactionRecapsControllers = express.Router();

// create
TransactionRecapsControllers.post(`/transaction-recaps-create`, VerifyToken(), async (req, res) => {
  try {
    var data = await req.body;
    const { result_token } = await req;

    data = { ...data, created_by: result_token?.unique_id || "52c4608c2f126708211b9e0a60eaf050" };

    const TransRecaps = await new ServiceTransactionRecaps(data);
    const upsert = await ps.$transaction(async (tx) => {
      return await TransRecaps.upsert(tx);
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
TransactionRecapsControllers.get(`/transaction-recaps-read/:uid?`, VerifyToken(), async (req, res) => {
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
    const TransRecaps = await new ServiceTransactionRecaps(data);

    if (uid) {
      const find = await TransRecaps.get();

      if (!find) {
        res.status(200).json({
          success: false,
          message: "data tidak ditemukan",
        });
        return;
      }

      result = find;
    } else {
      const find = await TransRecaps.getAll();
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
TransactionRecapsControllers.post(`/transaction-recaps-delete`, VerifyToken(), async (req, res) => {
  try {
    const data = await req.body;

    for (const uid of data) {
      const TransRecaps = await new ServiceTransactionRecaps({ unique_id: uid });

      const hapus = await TransRecaps.delete();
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

export default TransactionRecapsControllers;
