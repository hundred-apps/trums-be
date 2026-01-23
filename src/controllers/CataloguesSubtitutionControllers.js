import express from "express";
import CompaniesModel from "../models/CompaniesModel";
import { VerifyToken } from "../libs/jwt";
import { BaseResponse } from "../libs/BaseRespon";
import { ServiceCataloguesSubtitution } from "../services/CataloguesSubtitution";
import ps from "../models/PrismaModel";
import CataloguesModel from "../models/CataloguesModel";
import CataloguesSubtitution from "../models/CataloguesSubsitutionModel";
import TableConfig from "../config/TableConfig";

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

CataloguesSubtitutionsControllers.post(`/find-subtitutions-read/`, VerifyToken(), async (req, res) => {
  try {
    const { identitas = "" } = req.body;

    const rowCatalogues = await CataloguesModel.findMany({
      where: {
        OR: [
          { sn: { contains: identitas } },
          { name: { contains: identitas } },
          { unique_id: { contains: identitas } },
        ],
      },
      include: {
        brand: true,
        catalogues_substitutions: true,
      },
    });

    // ambil semua substitution_id
    const substitutionIds = rowCatalogues.flatMap((c) => c.catalogues_substitutions).map((s) => s.substitution_id);

    // query SEKALI
    const substitutions = await CataloguesSubtitution.findMany({
      where: {
        substitution_id: { in: substitutionIds },
      },
      include: {
        catalogues: {
          select: {
            unique_id: true,
            name: true,
            sn: true,
            brand: { select: { name: true } },
          },
        },
      },
    });

    // grouping
    const substitutionMap = {};
    for (const s of substitutions) {
      if (!substitutionMap[s.substitution_id]) {
        substitutionMap[s.substitution_id] = [];
      }
      substitutionMap[s.substitution_id].push(s);
    }

    // hasil akhir (PAKAI MAP BUKAN SET)
    var result = new Map();

    for (const row of rowCatalogues) {
      const subs = row.catalogues_substitutions.flatMap((s) => substitutionMap[s.substitution_id] || []);

      result.set(row.unique_id, {
        catalogue_id: row.unique_id,
        catalogue_name: row.name,
        sn: row.sn,
        brand_name: row.brand?.name,
        substitutions: subs,
      });
    }

    result = Array.from(result.values());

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
