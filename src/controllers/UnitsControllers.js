import express from "express";
import UnitsModel from "../models/UnitsModel";
import { ServicesUnits } from "../services/Units";
import ps from "../models/PrismaModel";
import { VerifyToken } from "../libs/jwt";

const UnitsControllers = express.Router();

const model = UnitsModel;

// create
UnitsControllers.post(`/unit-create`, VerifyToken(), async (req, res) => {
  try {
    var data = await req.body;
    const { result_token } = await req;

    data = { ...data, created_by: result_token?.unique_id || "52c4608c2f126708211b9e0a60eaf050" };

    const upsert = await ps.$transaction(async (tx) => {
      const units = new ServicesUnits(data);
      return await units.upsert(tx);
    });

    res.status(201).json({
      success: true,
      message: "berhasil",
      data: upsert.message,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
});

// read
UnitsControllers.get(`/unit-read/:uid?`, VerifyToken(), async (req, res) => {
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

    const units = new ServicesUnits(data);
    var result;

    if (uid) {
      const find = await units.get();

      if (!find) {
        res.status(200).json({
          success: false,
          message: "data tidak ditemukan",
        });
        return;
      }

      result = find;
    } else {
      const find = await units.getAll();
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
      message: error.message,
    });
  }
});

// delete
UnitsControllers.delete(`/unit-delete`, VerifyToken(), async (req, res) => {
  try {
    const data = await req.body;

    for (const uid of data) {
      const units = new ServicesUnits({ unique_id: uid });

      const hapus = await units.delete();
    }

    res.status(200).json({
      success: true,
      message: "berhasil delete ",
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
});

export default UnitsControllers;
