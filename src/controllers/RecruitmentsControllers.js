import express from "express";
import RecruitmentsModel from "../models/RecruitmentsModel";
import { ServiceRecuirtments } from "../services/human_capital/Recruitments";
import { GenerateDate, GenerateMd5, GenerateString } from "../libs/HandleGenerate";
import UploadFile from "../libs/HandleUpload";

const RecruitmentsControllers = express.Router();

const model = RecruitmentsModel;

// create
RecruitmentsControllers.post(`/recuirtment-create`, UploadFile.single("file"), async (req, res) => {
  try {
    var data = await req.body;
    var file = await req.file;
    const { result_token } = await req;

    data = { ...data, created_by: result_token?.unique_id || "6e4de569e4c7e869ea3a9c9de128148a" };

    if (!data.unique_id) {
      const Ucode = await GenerateString();
      data = { ...data, unique_code: Ucode };

      const generateId = await GenerateMd5(`${data.unique_code}`);
      data = { ...data, unique_id: generateId };
    }

    if (file) {
      const generateDate = await GenerateDate();

      const dataPhoto = {
        unique_id: file.filename.split(".")[0],
        // reference_id: "",
        filename: file.filename,
        mime_type: file.mimetype,
        image_path: "/files",
        created_at: generateDate,
      };

      data = { ...data, file: dataPhoto };
    }

    const recuirtment = await new ServiceRecuirtments(data);

    const upsert = await recuirtment.upsert();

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
RecruitmentsControllers.get(`/recuirtment-read/:uid?`, async (req, res) => {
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
        res.status(200).json({
          success: false,
          message: "data tidak ditemukan",
        });
        return;
      }

      result = find;
    } else {
      const find = await recuirtment.getAll();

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
RecruitmentsControllers.put(`/recuirtment-update/:uid`, async (req, res) => {
  try {
    const { uid } = await req.params;
    const data = await req.body;

    const update = await model.update({
      where: {
        unique_id: uid,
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
RecruitmentsControllers.delete(`/recuirtment-delete/:uid`, async (req, res) => {
  try {
    const { uid } = await req.params;
    const recuirtment = await new ServiceRecuirtments({ unique_id: uid });

    const hapus = await recuirtment.delete();

    if (!hapus.success) {
      return res.status(404).json({
        success: false,
        message: "data tidak ditemukan",
      });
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

export default RecruitmentsControllers;
