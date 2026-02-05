import express from "express";
import CompaniesModel from "../models/CompaniesModel";
import { VerifyToken } from "../libs/jwt";
import { BaseResponse } from "../libs/BaseRespon";
import { ServiceCataloguesSubtitution } from "../services/CataloguesSubtitution";
import ps from "../models/PrismaModel";
import CataloguesModel from "../models/CataloguesModel";
import CataloguesSubtitution from "../models/CataloguesSubsitutionModel";
import TableConfig from "../config/TableConfig";
import { ServiceSubstitutionName } from "../services/SubstitutionName";
import SubstitutionNameModel from "../models/SubstitutionNameModel";
import { HelperDelete } from "../helper/HelperDelete";

const SubstitutionNameControllers = express.Router();

// create
SubstitutionNameControllers.post(`/substitution-name-create`, VerifyToken(), async (req, res) => {
  try {
    var data = await req.body;
    const { result_token } = await req;

    // data = { ...data, created_by: result_token?.unique_id || "52c4608c2f126708211b9e0a60eaf050" };

    const subsName = await new ServiceSubstitutionName(data);
    const upsert = await ps.$transaction(async (tx) => {
      return await subsName.upsert(tx);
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
SubstitutionNameControllers.get(`/substitution-name-read/:uid?`, VerifyToken(), async (req, res) => {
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
    const catsSubs = await new ServiceSubstitutionName(data);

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
SubstitutionNameControllers.post(`/substitution-name-delete`, VerifyToken(), async (req, res) => {
  try {
    var data = await req.body;
    const { result_token } = await req;

    const upsert = await ps.$transaction(async (tx) => {
      for (const e of data) {
        const hapusData = { unique_id: e, created_by: result_token?.unique_id };
        const hapus = await HelperDelete(tx, "substitution_name", hapusData);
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

export default SubstitutionNameControllers;
