import express from "express";
import { VerifyToken } from "../libs/jwt";
import { ServiceCoordinates } from "../services/Coordinates";
import ps from "../models/PrismaModel";

const CoordinatesControllers = express.Router();

// create
CoordinatesControllers.post(`/coordinates-create`, VerifyToken(), async (req, res) => {
  try {
    var data = await req.body;
    const { result_token } = await req;

    data = { ...data, created_by: result_token?.unique_id || "52c4608c2f126708211b9e0a60eaf050" };

    const coordinate = await new ServiceCoordinates(data);

    const upsert = await ps.$transaction(async (tx) => {
      return await coordinate.upsert(tx);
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
CoordinatesControllers.get(`/coordinates-read/:uid?`, VerifyToken(), async (req, res) => {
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
    const coordinate = await new ServiceCoordinates(data);

    if (uid) {
      const find = await coordinate.get();

      if (!find) {
        res.status(200).json({
          success: false,
          message: "data tidak ditemukan",
        });
        return;
      }

      result = find;
    } else {
      const find = await coordinate.getAll();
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
CoordinatesControllers.post(`/coordinates-delete`, VerifyToken(), async (req, res) => {
  try {
    const data = await req.body;

    for (const e of data) {
      const coordinate = await new ServiceCoordinates({ unique_id: e });
      const hapus = await coordinate.delete();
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

export default CoordinatesControllers;
