import express from "express";
import CompaniesModel from "../models/CompaniesModel";
import { VerifyToken } from "../libs/jwt";
import { BaseResponse } from "../libs/BaseRespon";
import { ServiceCataloguesSubtitution } from "../services/CataloguesSubtitution";
import ps from "../models/PrismaModel";
import CataloguesModel from "../models/CataloguesModel";
import CataloguesSubtitution from "../models/CataloguesSubsitutionModel";
import TableConfig from "../config/TableConfig";
import SubstitutionNameModel from "../models/SubstitutionNameModel";
import { GenerateString } from "../libs/HandleGenerate";
import { ServiceSubstitutionName } from "../services/SubstitutionName";
import { HelperDelete } from "../helper/HelperDelete";
import InventoriesModel from "../models/inventory_management/InventoriesModel";

const CataloguesSubtitutionsControllers = express.Router();

// create
CataloguesSubtitutionsControllers.post(`/catalogues-subtitutions-create`, VerifyToken(), async (req, res) => {
  try {
    var data = await req.body;
    const { result_token } = await req;
    let result = [];
    // data = { ...data, created_by: result_token?.unique_id || "52c4608c2f126708211b9e0a60eaf050" };

    if (data.new && data.new.length > 0) {
      for (const e of data.new) {
        const uid = await GenerateString();

        const data1 = {
          catalogue_id: e.catalogue_id,
          subtitution_id: uid,
        };

        const catsSubs = await new ServiceCataloguesSubtitution(data1);
        const upsert = await ps.$transaction(async (tx) => {
          const upsCats = await catsSubs.upsert(tx);
          const dataName = {
            name: e.name,
            subtitution_id: uid,
          };

          const SubsName = await new ServiceSubstitutionName(dataName);
          // const upsert3 = await ps.$transaction(async (tx) => {
          await SubsName.upsert(tx);
          // });

          return upsCats;
        });

        const data2 = {
          catalogue_id: data.catalogue_id,
          subtitution_id: uid,
        };

        const catsSubs2 = await new ServiceCataloguesSubtitution(data2);
        const upsert2 = await ps.$transaction(async (tx) => {
          return await catsSubs2.upsert(tx);
        });

        result.push(upsert2.message);
      }
    } else {
      if (data.subtitution_id && data.subtitution_id.length > 0) {
        for (const subs of data.subtitution_id) {
          const data2 = {
            catalogue_id: data.catalogue_id,
            subtitution_id: subs,
          };

          const catsSubs2 = await new ServiceCataloguesSubtitution(data2);
          const upsert2 = await ps.$transaction(async (tx) => {
            return await catsSubs2.upsert(tx);
          });
          result.push(upsert2.message);
        }
      }
    }

    await BaseResponse(res, 201, req.result_token, result);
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

CataloguesSubtitutionsControllers.post(`/find-subtitutions/`, VerifyToken(), async (req, res) => {
  try {
    const { identitas = "" } = req.body;
    const { page = 1, limit = 10 } = req.query;
    const skip = (page - 1) * limit;

    const totalData = await CataloguesModel.count({
      where: {
        OR: [{ sn: { contains: identitas } }, { name: { contains: identitas } }, { unique_id: { equals: identitas } }],
      },
    });

    const rowCatalogues = await CataloguesModel.findMany({
      where: {
        OR: [{ sn: { contains: identitas } }, { name: { contains: identitas } }, { unique_id: { equals: identitas } }],
      },
      include: {
        brand: true,
        catalogues_substitutions: true,
      },
      skip: parseInt(skip),
      take: parseInt(limit),
    });

    const substitutionIds = rowCatalogues.flatMap((c) => c.catalogues_substitutions).map((s) => s.subtitution_id);

    const findName = await SubstitutionNameModel.findMany({
      where: {
        subtitution_id: {
          in: substitutionIds,
        },
      },
    });

    const substitution_name = await SubstitutionNameModel.findMany({
      where: { subtitution_id: { in: substitutionIds } },
    });

    for (const value of substitution_name) {
      const findSubs = await CataloguesSubtitution.findMany({
        where: {
          subtitution_id: value.subtitution_id,
        },
        include: {
          catalogues: {
            select: {
              unique_id: true,
              name: true,
              sn: true,
              brand: {
                select: {
                  name: true,
                },
              },
            },
          },
        },
      });

      let catalogue = [];
      for (const e of findSubs) {
        const findInventories = await InventoriesModel.findFirst({
          where: {
            catalogue_id: e.catalogue_id,
          },
        });

        const result = {
          unique_id: e.unique_id,
          catalogue_id: e.catalogue_id,
          catalogue_name: e.catalogues.name,
          sn: e.catalogues.sn,
          brand_name: e.catalogues.brand?.name || null,
          unit_name: findInventories?.unit_name || null,
        };

        catalogue.push(result);
      }

      value.catalogues = catalogue;
    }

    var result = new Map();

    for (const row of rowCatalogues) {
      // const subs = row.catalogues_substitutions.flatMap((s) => substitution_name[s.subtitution_id] || []);
      const subs = substitution_name.filter((c) =>
        row.catalogues_substitutions.some((v) => v.subtitution_id === c.subtitution_id),
      );

      result.set(row.unique_id, {
        catalogue_id: row.unique_id,
        catalogue_name: row.name,
        sn: row.sn,
        brand_name: row.brand?.name,
        substitutions: subs,
      });
    }

    var convertArr = Array.from(result.values());

    result = {
      current_page: parseInt(page),
      total_page: Math.ceil(totalData / limit), // Gunakan total data
      total_data: totalData, // Total data dari query count
      data: convertArr,
    };

    await BaseResponse(res, 200, req.result_token, result.data, "berhasil", true, result);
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
    var data = await req.body;
    const { result_token } = await req;

    const upsert = await ps.$transaction(async (tx) => {
      for (const e of data) {
        const hapusData = { unique_id: e, created_by: result_token?.unique_id };
        const hapus = await HelperDelete(tx, "catalogues_substitutions", hapusData);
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

export default CataloguesSubtitutionsControllers;
