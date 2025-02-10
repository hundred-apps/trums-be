import express from "express";
import PositionModel from "../models/PositionModel";
import { ServicesPosition } from "../services/human_capital/Position";
import CekUserAgent from "../libs/CekUserAgent";
import { VerifyToken } from "../libs/jwt";

const PositionControllers = express.Router();

const model = PositionModel;

// create
PositionControllers.post(`/position-create`, VerifyToken(), async (req, res) => {
  try {
    var data = await req.body;
    const { result_token } = await req;

    data = { ...data, created_by: result_token?.unique_id || "52c4608c2f126708211b9e0a60eaf050" };

    const position = new ServicesPosition(data);
    const upsert = await position.upsert();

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
PositionControllers.delete(`/position-delete`, async (req, res) => {
  try {
    const data = await req.body;

    for (const e of data) {
      const position = new ServicesPosition({ unique_id: e });

      const hapus = await position.delete();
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
