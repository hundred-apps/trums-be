import express from "express";
import { ServicesDepartements } from "../services/human_capital/Departements";
import { GenerateDate, GenerateMd5 } from "../libs/HandleGenerate";
import PositionModel from "../models/PositionModel";
import { ServicesPosition } from "../services/human_capital/Position";
import CekUserAgent from "../libs/CekUserAgent";

const PositionControllers = express.Router();

const model = PositionModel;

// create
PositionControllers.post(`/position-create`, async (req, res) => {
  try {
    var data = await req.body;
    const date = await GenerateDate();

    data = { ...data, created_by: result_token?.unique_id || "6e4de569e4c7e869ea3a9c9de128148a" };

    if (!data.unique_id) {
      const generateId = await GenerateMd5(`${data.name}-${date}`);
      data.unique_id = generateId;
    }

    const departement = new ServicesPosition(data);
    const upsert = await departement.upsert();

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
PositionControllers.get(`/position-read/:uid?`, async (req, res) => {
  try {
    const { uid } = await req.params;
    const position = new ServicesPosition({ unique_id: uid });
    var result;

    if (uid) {
      const find = await position.get();

      if (!find) {
        res.status(200).json({
          success: false,
          message: "data tidak ditemukan",
        });
        return;
      }

      result = find;
    } else {
      const find = await position.getAll();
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
PositionControllers.put(`/position-update/:uid`, async (req, res) => {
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
PositionControllers.delete(`/position-delete/:uid`, async (req, res) => {
  try {
    const { uid } = await req.params;

    const position = new ServicesPosition({ unique_id: uid });

    const hapus = await position.detele();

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

export default PositionControllers;
