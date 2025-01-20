import express from "express";
import RecruitmentsModel from "../models/RecruitmentsModel";
import { ServiceRecuirtments } from "../services/human_capital/Recruitments";
import CekUserAgent from "../libs/CekUserAgent";
import { GenerateMd5 } from "../libs/HandleGenerate";
import UploadFile from "../libs/HandleUpload";

const RecruitmentsControllers = express.Router();

const model = RecruitmentsModel;

// create
RecruitmentsControllers.post(`/recuirtment-create`, UploadFile.any("resume"), async (req, res) => {
  try {
    var data = await req.body;
    const { result_token } = await req;

    data = { ...data, created_by: "6e4de569e4c7e869ea3a9c9de128148a" };

    if (CekUserAgent(req)) {
      const generateId = await GenerateMd5(`${data.unique_code}`);
      data = { ...data, unique_id: generateId };
    }

    const recuirtment = await new ServiceRecuirtments(data);

    await recuirtment.upsert();

    res.status(201).json({
      success: true,
      message: "berhasil",
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message,
    });
  }
});

// read
RecruitmentsControllers.get(`/recuirtment-read/:uid?`, async (req, res) => {
  try {
    const { uid } = await req.params;
    const recuirtment = await new ServiceRecuirtments({ unique_id: uid });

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
      error: error.message,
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
      error: error.message,
    });
  }
});

// delete
RecruitmentsControllers.delete(`/recuirtment-delete/:uid`, async (req, res) => {
  try {
    const { uid } = await req.params;
    const recuirtment = await new ServiceRecuirtments({ unique_id: uid });

    const hapus = await recuirtment.detele();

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
      error: error.message,
    });
  }
});

export default RecruitmentsControllers;
