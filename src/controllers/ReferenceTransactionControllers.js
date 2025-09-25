import express from "express";
import { ServiceCompanies } from "../services/Companies";
import CompaniesModel from "../models/CompaniesModel";
import { VerifyToken } from "../libs/jwt";
import { ServiceAdjustmentsTransaction } from "../services/AdjustmentsTransaction";
import { ServiceRefrenceTransaction } from "../services/RefrenceTransaction";
import ps from "../models/PrismaModel";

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
        res.status(200).json({
          success: false,
          message: "data tidak ditemukan",
        });
        return;
      }

      result = find;
    } else {
      const find = await RfTransaction.getAll();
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
ReferenceTransactionControllers.post(`/reference-transaction-delete`, VerifyToken(), async (req, res) => {
  try {
    const data = await req.body;

    for (const uid of data) {
      const RfTransaction = await new ServiceRefrenceTransaction({ unique_id: uid });

      const hapus = await RfTransaction.delete();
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

export default ReferenceTransactionControllers;
