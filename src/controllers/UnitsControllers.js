import express from "express";

import UnitsModel from "../models/UnitsModel";
import { ServicesUnits } from "../services/Units";
import { GenerateDate, GenerateMd5 } from "../libs/HandleGenerate";
import ps from "../models/PrismaModel";

const UnitsControllers = express.Router();

const model = UnitsModel;

// create
UnitsControllers.post(`/unit-create`, async (req, res) => {
  try {
    var data = await req.body;
    const { result_token } = await req;
    const date = await GenerateDate();

    data = { ...data, created_by: result_token?.unique_id || "6e4de569e4c7e869ea3a9c9de128148a" };

    if (!data.unique_id) {
      const generateId = await GenerateMd5(`${data.name}-${date}`);
      data.unique_id = generateId;
    }

    await ps.$transaction(async (tx) => {
      const units = new ServicesUnits(data);
      const upsert = await units.upsert(tx);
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
UnitsControllers.get(`/unit-read/:uid?`, async (req, res) => {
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

// update
UnitsControllers.put(`/unit-update/:uid`, async (req, res) => {
  try {
    const { uid } = await req.params;
    const data = await req.body;

    const update = await model.update({
      where: {
        id: uid,
      },
      data: data,
    });

    res.status(200).json({
      success: true,
      message: "berhasil update",
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
});

// delete
UnitsControllers.delete(`/unit-delete/:uid`, async (req, res) => {
  try {
    const { uid } = await req.params;

    const units = new ServicesUnits({ unique_id: uid });

    const hapus = await units.delete();

    if (!hapus.success) {
      return res.status(404).json({
        success: false,
        message: hapus.message,
      });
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
