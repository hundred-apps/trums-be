import express from "express";
import PositionModel from "../models/PositionModel";
import { ServicesPosition } from "../services/human_capital/Position";
import CekUserAgent from "../libs/CekUserAgent";
import { VerifyToken } from "../libs/jwt";
import { BaseResponse } from "../libs/BaseRespon";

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

    await BaseResponse(res, 201, req.result_token, upsert.message);
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
});

// read
PositionControllers.get(`/position-read/:uid?`, VerifyToken(), async (req, res) => {
  try {
    const { uid } = await req.params;
    const position = new ServicesPosition({ unique_id: uid });
    var result;

    if (uid) {
      const find = await position.get();

      if (!find) {
        return await BaseResponse(res, 404, req.result_token, result, "data tidak ditemukan", false);

        return;
      }

      result = find;
    } else {
      const find = await position.getAll();
      result = find;
    }

    await BaseResponse(res, 200, req.result_token, result);
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
});

// delete
PositionControllers.post(`/position-delete`, VerifyToken(), async (req, res) => {
  try {
    const data = await req.body;

    for (const e of data) {
      const position = new ServicesPosition({ unique_id: e });

      const hapus = await position.delete();
    }

    await BaseResponse(res, 200, req.result_token, false, "berhasil delete");
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
});

export default PositionControllers;
