import express from "express";
import OffersModel from "../models/OffersModel";
import { ServiceOffers } from "../services/Offers";
import { VerifyToken } from "../libs/jwt";
import UploadFile from "../libs/HandleUpload";
import ps from "../models/PrismaModel";

const OffersControllers = express.Router();

const model = OffersModel;

// create
OffersControllers.post(`/offers-create`, VerifyToken(), UploadFile.any("files"), async (req, res) => {
  try {
    var data = await req.body;
    const files = await req.files;
    const { result_token } = await req;

    data = { ...data, created_by: result_token?.unique_id || "52c4608c2f126708211b9e0a60eaf050" };
    if (files) data = { ...data, files: files };

    const offers = await new ServiceOffers(data);
    const upsert = await ps.$transaction(async (tx) => {
      return await offers.upsert(tx);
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
OffersControllers.get(`/offers-read/:uid?`, VerifyToken(), async (req, res) => {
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
    const offers = await new ServiceOffers(data);

    if (uid) {
      const find = await offers.get();

      if (!find) {
        res.status(200).json({
          success: false,
          message: "data tidak ditemukan",
        });
        return;
      }

      result = find;
    } else {
      const find = await offers.getAll();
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
OffersControllers.post(`/offers-delete`, VerifyToken(), async (req, res) => {
  try {
    const data = await req.body;

    for (const uid of data) {
      const offers = await new ServiceOffers({ unique_id: uid });

      const hapus = await offers.delete();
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

export default OffersControllers;
