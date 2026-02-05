import express from "express";
import RecruitmentsModel from "../models/RecruitmentsModel";
import { ServiceRecuirtments } from "../services/human_capital/Recruitments";
import { GenerateDate } from "../libs/HandleGenerate";
import UploadFile from "../libs/HandleUpload";
import { VerifyToken } from "../libs/jwt";
import { BaseResponse } from "../libs/BaseRespon";
import { HelperDelete } from "../helper/HelperDelete";
import ps from "../models/PrismaModel";

const RecruitmentsControllers = express.Router();

const model = RecruitmentsModel;

// create
RecruitmentsControllers.post(`/recruitment-create`, UploadFile.single("file"), VerifyToken(), async (req, res) => {
  try {
    var data = await req.body;
    var file = await req.file;
    const { result_token } = await req;

    data = { ...data, created_by: result_token?.unique_id || "52c4608c2f126708211b9e0a60eaf050" };

    if (file) {
      const generateDate = await GenerateDate();

      const dataPhoto = {
        unique_id: file.filename.split(".")[0],
        filename: file.filename,
        filename_original: file.originalname,
        mime_type: file.mimetype,
        image_path: "/files",
        created_at: generateDate,
      };

      data = { ...data, file: dataPhoto };
    }

    const recuirtment = await new ServiceRecuirtments(data);

    const upsert = await recuirtment.upsert();

    await BaseResponse(res, 201, req.result_token, upsert.message);
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
});

// read
RecruitmentsControllers.get(`/recruitment-read/:uid?`, VerifyToken(), async (req, res) => {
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

    const recuirtment = await new ServiceRecuirtments(data);

    var result;

    if (uid) {
      const find = await recuirtment.get();

      if (!find) {
        return await BaseResponse(res, 404, req.result_token, result, "data tidak ditemukan", false);

        return;
      }

      result = find;
    } else {
      const find = await recuirtment.getAll();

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
RecruitmentsControllers.post(`/recruitment-delete`, VerifyToken(), async (req, res) => {
  try {
    var data = await req.body;
    const { result_token } = await req;

    const upsert = await ps.$transaction(async (tx) => {
      for (const e of data) {
        const hapusData = { unique_id: e, created_by: result_token?.unique_id };
        const hapus = await HelperDelete(tx, "recruitments", hapusData, true);
      }
    });

    await BaseResponse(res, 201, req.result_token, false, "berhasil delete");
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
});

export default RecruitmentsControllers;
