import express from "express";
import { ServicesCanvassing } from "../../services/scm/Canvassing";
import { VerifyToken } from "../../libs/jwt";
import UploadFile from "../../libs/HandleUpload";

const CanvassingControllers = express.Router();

// create
CanvassingControllers.post(`/canvassing-create`, VerifyToken(), UploadFile.any("files"), async (req, res) => {
  try {
    var data = await req.body;
    const files = await req.files;
    const { result_token } = await req;
    data = { ...data, created_by: result_token?.unique_id || "52c4608c2f126708211b9e0a60eaf050" };
    if (files && files.length > 0) data = { ...data, files: files };

    const canvassing = new ServicesCanvassing(data);
    const upsert = await canvassing.upsert();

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
CanvassingControllers.get(`/canvassing-read/:uid?`, VerifyToken(), async (req, res) => {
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

    const canvassing = new ServicesCanvassing(data);
    var result;

    if (uid) {
      const find = await canvassing.get();

      if (!find) {
        res.status(404).json({
          success: false,
          message: "data tidak ditemukan",
        });
        return;
      }

      result = find;
    } else {
      const find = await canvassing.getAll();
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
CanvassingControllers.post(`/canvassing-delete`, VerifyToken(), async (req, res) => {
  try {
    const data = await req.body;

    for (const e of data) {
      const canvassing = new ServicesCanvassing({ unique_id: e });

      const hapus = await canvassing.delete();
    }

    res.status(200).json({
      success: true,
      message: "berhasil delete",
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
});

export default CanvassingControllers;
