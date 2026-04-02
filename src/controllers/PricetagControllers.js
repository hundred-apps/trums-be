import express from "express";
import { VerifyToken } from "../libs/jwt";
import ps from "../models/PrismaModel";
import { ServicePriceTag } from "../services/Pricetag";
import UploadFile from "../libs/HandleUpload";
import { BaseResponse } from "../libs/BaseRespon";
import { HelperDelete } from "../helper/HelperDelete";

const PricetagControllers = express.Router();

// create
PricetagControllers.post(`/pricetag-create`, UploadFile.any("files"), VerifyToken(), async (req, res) => {
  try {
    let data = req.body;
    const files = req.files || [];
    const { result_token } = req;

    // created_by
    data.created_by = result_token?.unique_id || "52c4608c2f126708211b9e0a60eaf050";

    // Penampung
    const rootFiles = [];
    const itemFiles = {};

    // Grouping
    for (const f of files) {
      if (f.fieldname === "files") {
        rootFiles.push(f);
        continue;
      }

      // files (root)
      var n = f.fieldname.match(/^files(?:\[(\d+)\])?$/);
      if (n) {
        rootFiles.push(f);
        continue;
      }
      // pricetag_item[i][files]
      const m = f.fieldname.match(/^pricetag_item\[(\d+)\]\[files\]$/);
      if (m) {
        (itemFiles[m[1]] ??= []).push(f);
      }
    }

    // Assign
    if (rootFiles.length) data.files = rootFiles;

    data.pricetag_item = (data.pricetag_item || []).map((item, i) => ({
      ...item,
      files: itemFiles[i] || [],
    }));
    const Pricetag = await new ServicePriceTag(data);
    const upsert = await ps.$transaction(
      async (tx) => {
        return await Pricetag.upsert(tx);
      },
      {
        timeout: 180000, // 3 menit
        maxWait: 200000,
      },
    );

    if (!upsert.success) throw new Error(upsert.message);

    await BaseResponse(res, 201, req.result_token, upsert.message);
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
        return await BaseResponse(res, 404, req.result_token, result, "data tidak ditemukan", false);
      }

      result = find;
    } else {
      const find = await Pricetag.getAll();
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
PricetagControllers.post(`/pricetag-delete`, VerifyToken(), async (req, res) => {
  try {
    var data = await req.body;
    const { result_token } = await req;

    const upsert = await ps.$transaction(async (tx) => {
      for (const e of data) {
        const hapusData = { unique_id: e, created_by: result_token?.unique_id };
        const hapus = await HelperDelete(tx, "pricetag", hapusData, true);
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

export default PricetagControllers;
