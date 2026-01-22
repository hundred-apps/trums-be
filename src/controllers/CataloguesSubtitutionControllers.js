import express from "express";
import CompaniesModel from "../models/CompaniesModel";
import { VerifyToken } from "../libs/jwt";
import { BaseResponse } from "../libs/BaseRespon";
import { ServiceCataloguesSubtitution } from "../services/CataloguesSubtitution";
import ps from "../models/PrismaModel";

const CataloguesSubtitutionsControllers = express.Router();

// create
CataloguesSubtitutionsControllers.post(`/catalogues-subtitutions-create`, VerifyToken(), async (req, res) => {
  try {
    var data = await req.body;
    const { result_token } = await req;

    // data = { ...data, created_by: result_token?.unique_id || "52c4608c2f126708211b9e0a60eaf050" };

    const catsSubs = await new ServiceCataloguesSubtitution(data);
    const upsert = await ps.$transaction(async (tx) => {
      return await catsSubs.upsert(tx);
    });

    await BaseResponse(res, 201, req.result_token, upsert.message);
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message,
    });
  }
});

// read
CataloguesSubtitutionsControllers.get(`/catalogues-subtitutions-read/:uid?`, VerifyToken(), async (req, res) => {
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
    const catsSubs = await new ServiceCataloguesSubtitution(data);

    if (uid) {
      const find = await catsSubs.get();

      if (!find) {
        return await BaseResponse(res, 404, req.result_token, result, "data tidak ditemukan", false);
      }

      result = find;
    } else {
      const find = await catsSubs.getAll();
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

CataloguesSubtitutionsControllers.get(`/catalogues-subtitutions-read/:uid?`, VerifyToken(), async (req, res) => {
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
    const catsSubs = await new ServiceCataloguesSubtitution(data);

    if (uid) {
      const find = await catsSubs.get();

      if (!find) {
        return await BaseResponse(res, 404, req.result_token, result, "data tidak ditemukan", false);
      }

      result = find;
    } else {
      const find = await catsSubs.getAll();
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
CataloguesSubtitutionsControllers.post(`/catalogues-subtitutions-delete`, VerifyToken(), async (req, res) => {
  try {
    const data = await req.body;

    for (const uid of data) {
      const catsSubs = await new ServiceCataloguesSubtitution({ unique_id: uid });

      const hapus = await catsSubs.delete();
    }

    await BaseResponse(res, 201, req.result_token, false, "berhasil delete");
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message,
    });
  }
});

export default CataloguesSubtitutionsControllers;
