import express from "express";
import { VerifyToken } from "../libs/jwt";
import { ServiceChecklistOptionValue } from "../services/ChecklistOptionValue";
import ps from "../models/PrismaModel";

const ChecklistOptionValueControllers = express.Router();

// create
ChecklistOptionValueControllers.post(`/checklist-option-value-create`, VerifyToken(), async (req, res) => {
  try {
    let data = await req.body;
    const { result_token } = await req;

    // data = { ...data, created_by: result_token?.unique_id || "52c4608c2f126708211b9e0a60eaf050" };

    const upsert = await ps.$transaction(async (tx) => {
      const ClOptionValue = new ServiceChecklistOptionValue(data);
      return await ClOptionValue.upsert(tx);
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
ChecklistOptionValueControllers.get(`/checklist-option-value-read/:uid?`, VerifyToken(), async (req, res) => {
  try {
    const { uid } = await req.params;
    const { page = 1, limit = 10 } = req.query;
    const filter = req.body;

    const data = {
      id: +uid,
      page,
      limit,
      filter,
    };

    var result;
    const ClOptionValue = new ServiceChecklistOptionValue(data);

    if (uid) {
      const find = await ClOptionValue.get();

      if (!find) {
        res.status(200).json({
          success: false,
          message: "data tidak ditemukan",
        });
        return;
      }

      result = find;
    } else {
      const find = await ClOptionValue.getAll();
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
ChecklistOptionValueControllers.post(`/checklist-option-value-delete`, VerifyToken(), async (req, res) => {
  try {
    const data = await req.body;

    for (const e of data) {
      const ClOptionValue = new ServiceChecklistOptionValue({ id: +e });
      const hapus = await ClOptionValue.delete();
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

export default ChecklistOptionValueControllers;
