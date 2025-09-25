import express from "express";
import { ServiceCompanies } from "../services/Companies";
import CompaniesModel from "../models/CompaniesModel";
import { VerifyToken } from "../libs/jwt";
import { ServiceAdjustmentsTransaction } from "../services/AdjustmentsTransaction";

const AdjustmentsTransactionControllers = express.Router();

const model = CompaniesModel;

// create
AdjustmentsTransactionControllers.post(`/adjustments-transaction-create`, VerifyToken(), async (req, res) => {
  try {
    var data = await req.body;
    const { result_token } = await req;

    data = { ...data, created_by: result_token?.unique_id || "52c4608c2f126708211b9e0a60eaf050" };

    const AMTransaction = await new ServiceAdjustmentsTransaction(data);
    const upsert = await AMTransaction.upsert();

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
        res.status(200).json({
          success: false,
          message: "data tidak ditemukan",
        });
        return;
      }

      result = find;
    } else {
      const find = await AMTransaction.getAll();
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
AdjustmentsTransactionControllers.post(`/adjustments-transaction-delete`, VerifyToken(), async (req, res) => {
  try {
    const data = await req.body;

    for (const uid of data) {
      const AMTransaction = await new ServiceAdjustmentsTransaction({ unique_id: uid });

      const hapus = await AMTransaction.delete();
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

export default AdjustmentsTransactionControllers;
