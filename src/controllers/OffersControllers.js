import express from "express";
import OffersModel from "../models/OffersModel";
import { ServiceOffers } from "../services/Offers";
import { VerifyToken } from "../libs/jwt";
import UploadFile from "../libs/HandleUpload";
import ps from "../models/PrismaModel";
import { BaseResponse } from "../libs/BaseRespon";
import { HelperDelete } from "../helper/HelperDelete";

const OffersControllers = express.Router();

const model = OffersModel;

// create
OffersControllers.post(`/offers-create`, UploadFile.any("files"), VerifyToken(), async (req, res) => {
  try {
    var data = await req.body;
    const files = await req.files;
    const { result_token } = await req;

    data = { ...data, created_by: result_token?.unique_id || "52c4608c2f126708211b9e0a60eaf050" };
    if (files) data = { ...data, files: files };

    const offers = await new ServiceOffers(data);
    const upsert = await ps.$transaction(
      async (tx) => {
        return await offers.upsert(tx);
      },
      { timeout: 20000, maxWait: 30000 },
    );

    await BaseResponse(res, 201, req.result_token, upsert.message);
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
        return await BaseResponse(res, 404, req.result_token, result, "data tidak ditemukan", false);

        return;
      }

      result = find;
    } else {
      const find = await offers.getAll();
      result = find;
    }

    await BaseResponse(res, 200, req.result_token, result);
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
    var data = await req.body;
    const { result_token } = await req;

    const upsert = await ps.$transaction(async (tx) => {
      for (const e of data) {
        const hapusData = { unique_id: e, created_by: result_token?.unique_id };
        const hapus = await HelperDelete(tx, "offers", hapusData, true);
      }
    });

    await BaseResponse(res, 201, req.result_token, false, "berhasil delete");
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message,
    });
  }
});

export default OffersControllers;
