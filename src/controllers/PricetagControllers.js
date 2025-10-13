import express from "express";
import { VerifyToken } from "../libs/jwt";
import ps from "../models/PrismaModel";
import { ServicePriceTag } from "../services/Pricetag";
import UploadFile from "../libs/HandleUpload";

const PricetagControllers = express.Router();

// create
PricetagControllers.post(`/pricetag-create`, VerifyToken(), UploadFile.any("files"), async (req, res) => {
  try {
    var data = await req.body;
    const { result_token } = await req;
    const files = await req.files;

    data = { ...data, created_by: result_token?.unique_id || "52c4608c2f126708211b9e0a60eaf050" };
    if (files && files.length > 0) data = { ...data, files: files };

    const Pricetag = await new ServicePriceTag(data);
    const upsert = await ps.$transaction(async (tx) => {
      return await Pricetag.upsert(tx);
    });

    if (!upsert.success) throw new Error(upsert.message);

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
PricetagControllers.get(`/pricetag-read/:uid?`, VerifyToken(), async (req, res) => {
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
    const Pricetag = await new ServicePriceTag(data);

    if (uid) {
      const find = await Pricetag.get();

      if (!find) {
        res.status(200).json({
          success: false,
          message: "data tidak ditemukan",
        });
        return;
      }

      result = find;
    } else {
      const find = await Pricetag.getAll();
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
PricetagControllers.post(`/pricetag-delete`, VerifyToken(), async (req, res) => {
  try {
    const data = await req.body;

    for (const uid of data) {
      const Pricetag = await new ServicePriceTag({ unique_id: uid });

      const hapus = await Pricetag.delete();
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

export default PricetagControllers;
