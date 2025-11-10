import express from "express";
import { ServicesCanvassing } from "../../services/scm/Canvassing";
import { VerifyToken } from "../../libs/jwt";
import UploadFile from "../../libs/HandleUpload";
import { BaseResponse } from "../../libs/BaseRespon";

const CanvassingControllers = express.Router();

// create
CanvassingControllers.post(`/canvassing-create`, UploadFile.any("files"), VerifyToken(), async (req, res) => {
  try {
    var data = await req.body;
    const files = await req.files;
    const { result_token } = await req;
    data = { ...data, created_by: result_token?.unique_id || "52c4608c2f126708211b9e0a60eaf050" };
    if (files && files.length > 0) data = { ...data, files: files };

    // throw new Error("stop");q

    const canvassing = new ServicesCanvassing(data);
    const upsert = await canvassing.upsert();

    await BaseResponse(res, 201, req.result_token, upsert.message);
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
        await BaseResponse(res, 404, req.result_token, result, false);

        return;
      }

      result = find;
    } else {
      const find = await canvassing.getAll();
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
CanvassingControllers.post(`/canvassing-delete`, VerifyToken(), async (req, res) => {
  try {
    const data = await req.body;

    for (const e of data) {
      const canvassing = new ServicesCanvassing({ unique_id: e });

      const hapus = await canvassing.delete();
    }

    await BaseResponse(res, 201, req.result_token, false, "berhasil delete");
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
});

export default CanvassingControllers;
