import express from "express";
import { CatalogueExample } from "../services/Catalogues";
import UploadFile from "../libs/HandleUpload";
import CekUserAgent from "../libs/CekUserAgent";
import { GenerateString } from "../libs/HandleGenerate";
import CataloguesModel from "../models/CataloguesModel";
import ps from "../models/PrismaModel";
import InventoriesModel from "../models/inventory_management/InventoriesModel";
import { VerifyToken } from "../libs/jwt";
import { HelperTrailQuantity } from "../helper/HelperItemRequestTrail";
import { BaseResponse } from "../libs/BaseRespon";
import { HelperGetFiles } from "../helper/HelperFiles";
import { HelperDelete } from "../helper/HelperDelete";
import { DeleteFiles } from "../libs/DeleteFiles";

const CataloguesControllers = express.Router();

// create
CataloguesControllers.post(`/catalogues-create`, UploadFile.any("files"), VerifyToken(), async (req, res) => {
  const files = req.files || [];

  let savedFiles = files;

  try {
    let data = await req.body;
    const { result_token } = await req;

    data = { ...data, created_by: result_token?.unique_id || "52c4608c2f126708211b9e0a60eaf050" };

    // if (!data.unique_id && data.name) {
    //   const name = data.name.trim();
    //   const sn = data.sn?.trim();

    //   let whereCondition = {
    //     name: {
    //       equals: name,
    //     },
    //   };

    //   // kalau SN ada → cek name + sn
    //   if (sn) {
    //     whereCondition.sn = sn;
    //   } else {
    //     // kalau SN kosong → cek yang SN nya juga kosong/null
    //     whereCondition.sn = null;
    //   }

    //   const cekData = await CataloguesModel.findFirst({
    //     where: whereCondition,
    //   });

    //   if (cekData) {
    //     await BaseResponse(res, 200, req.result_token, cekData, "berhasil");
    //     return;
    //   }

    //   const generateId = await GenerateString();
    //   data = { ...data, unique_id: generateId };
    // }

    const rootFiles = []; // files[i]
    // const itemFiles = []; // files[i]
    for (const f of files) {
      const index = rootFiles.length;

      let m;

      if (f.fieldname === "files") {
        rootFiles.push({
          ...f,
          type: req.body.files?.[index]?.type || null,
        });
        continue;
      }

      m = f.fieldname.match(/^files\[(\d+)\]$/);
      if (m) {
        const index = Number(m[1]);

        rootFiles[index] = {
          ...f,
          type: req.body.files?.[index]?.type || null,
        };
        continue;
      }

      // ✅ inspection_item[i][files]
      // m = f.fieldname.match(/^inspection_item\[(\d+)\]\[files\]$/);
      // if (m) {
      //   (itemFiles[m[1]] ??= []).push(f);

      //   continue;
      // }
    }

    data.files = rootFiles;

    const upsert = await ps.$transaction(async (tx) => {
      const catalogue = new CatalogueExample(data);
      return await catalogue.upsert(tx);
    });

    if (!upsert.success) {
      return res.status(500).json({
        success: false,
        message: upsert.message,
      });
    }

    await BaseResponse(res, 201, req.result_token, upsert.message, "berhasil");
  } catch (error) {
    if (savedFiles && savedFiles?.length >= 1) {
      for (const filePath of savedFiles) {
        await DeleteFiles(filePath.filename);
      }
    }

    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
});

// read
CataloguesControllers.get(`/catalogues-read/:uid?`, VerifyToken(), async (req, res) => {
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

    let result;
    const catalogue = new CatalogueExample(data);

    if (uid) {
      result = await catalogue.get();

      if (!result) {
        return await BaseResponse(res, 404, req.result_token, false, "data tidak ditemukan", false);
      }
    } else {
      result = await catalogue.getAll();
    }

    await BaseResponse(res, 200, req.result_token, result);
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
});

// read
CataloguesControllers.post(`/catalogues-inventory`, VerifyToken(), async (req, res) => {
  try {
    const { keyword, location, limit = 10, offset = 1 } = req.body;
    const parsedLimit = parseInt(limit);
    const parsedOffset = parseInt(offset);
    const skip = (parsedOffset - 1) * parsedLimit;

    // Build where conditions untuk search
    const buildWhereCondition = (keyword, location) => {
      const whereCondition = {};

      if (keyword) {
        whereCondition.OR = [
          { unique_id: { contains: keyword } },
          { name: { contains: keyword } },
          { sn: { contains: keyword } },
          { description: { contains: keyword } },
        ];
      }

      return whereCondition;
    };

    const buildInventoryWhereCondition = (keyword, location) => {
      const whereCondition = {};

      const keywordConditions = keyword
        ? [
            { unique_id: { contains: keyword } },
            { sn: { contains: keyword } },
            {
              catalogue: {
                OR: [
                  { unique_id: { contains: keyword } },
                  { name: { contains: keyword } },
                  { sn: { contains: keyword } },
                  { description: { contains: keyword } },
                ],
              },
            },
            {
              location: {
                OR: [
                  { unique_id: { contains: keyword } },
                  { name: { contains: keyword } },
                  { sn: { contains: keyword } },
                  { description: { contains: keyword } },
                ],
              },
            },
            {
              unit: {
                OR: [{ unique_id: { contains: keyword } }, { name: { contains: keyword } }],
              },
            },
          ]
        : [];

      const locationCondition = location
        ? {
            location: {
              OR: [{ unique_id: { contains: location } }, { name: { contains: location } }],
            },
          }
        : null;

      // syarat wajib: catalogue_id not null
      const baseCondition = { NOT: [{ catalogue_id: null }, { location_id: null }] };

      if (keywordConditions.length && locationCondition) {
        // keyword + location
        whereCondition.AND = [baseCondition, { OR: keywordConditions }, locationCondition];
      } else if (keywordConditions.length) {
        // hanya keyword
        whereCondition.AND = [baseCondition, { OR: keywordConditions }];
      } else if (locationCondition) {
        // hanya location
        whereCondition.AND = [baseCondition, locationCondition];
      } else {
        // hanya catalogue_id not null
        Object.assign(whereCondition, baseCondition);
      }

      return whereCondition;
    };

    // Query SEMUA data terlebih dahulu (untuk search yang akurat)
    const catalogueData = await CataloguesModel.findMany({
      where: buildWhereCondition(keyword, location),
      select: {
        unique_id: true,
        name: true,
        sn: true,
        brand: true,
      },
      take: limit ?? 10,
    });

    if (catalogueData.length > 0) {
      for (const item of catalogueData) {
        const findFiles = await HelperGetFiles("catalogues", item.unique_id);
        item.files = findFiles;
      }
    }

    const inventoryData = await InventoriesModel.findMany({
      where: buildInventoryWhereCondition(keyword, location),
      select: {
        unique_id: true,
        sn: true,
        quantity: true,
        catalogue: {
          select: {
            unique_id: true,
            name: true,
            brand: true,
          },
        },
        location: {
          select: {
            unique_id: true,
            name: true,
          },
        },
        unit: {
          select: {
            unique_id: true,
            name: true,
          },
        },
      },
      take: limit ?? 10,
    });

    // Transform data
    const catalogueResults = catalogueData.map((item) => ({
      type: "catalogue",
      catalogue_id: item?.unique_id,
      catalogue_name: item?.name,
      sn_number: item?.sn,
      brand_id: item?.brand?.unique_id ?? "-",
      brand_name: item?.brand?.name ?? "-",
      location: "-",
      files: item?.files || [],
    }));

    const inventoryResults = [];

    for (const item of inventoryData) {
      const findFiles = await HelperGetFiles("catalogues", item?.catalogue?.unique_id);
      item.files = findFiles;

      const result = {
        type: "inventory",
        inventory_id: item?.unique_id,
        quantity: item?.quantity ?? 0,
        catalogue_id: item?.catalogue?.unique_id ?? "-",
        catalogue_name: item.catalogue?.name ?? "-",
        sn_number: item?.sn,
        brand_id: item?.catalogue?.brand?.unique_id ?? "-",
        brand_name: item?.catalogue?.brand?.name ?? "-",
        location_id: item?.location?.unique_id ?? "-",
        location_name: item?.location?.name ?? "-",
        unit_id: item?.unit?.unique_id,
        unit_name: item?.unit?.name ?? "-",
        files: item?.files || [],
      };

      const res = await HelperTrailQuantity(result.inventory_id, result);
      inventoryResults.push(res);
    }

    // Gabungkan SEMUA hasil
    const allResults = [...inventoryResults, ...catalogueResults];

    // Hitung total data
    const totalData = allResults.length;
    const totalPages = Math.ceil(totalData / parsedLimit);

    // Apply pagination ke hasil gabungan
    const paginatedResults = allResults.slice(skip, skip + parsedLimit);

    const extra = {
      current_page: parsedOffset,
      total_page: totalPages,
      total_data: totalData,
      limit: parsedLimit,
      // query: paginatedResults, // Ini yang sudah di-paginate dengan benar
    };
    await BaseResponse(res, 200, req.result_token, paginatedResults, "berhasil", true, extra);
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
});

// delete
CataloguesControllers.post(`/catalogues-delete`, VerifyToken(), async (req, res) => {
  try {
    var data = await req.body;
    const { result_token } = await req;

    const upsert = await ps.$transaction(async (tx) => {
      for (const e of data) {
        const hapusData = { unique_id: e, created_by: result_token?.unique_id };
        const hapus = await HelperDelete(tx, "catalogues", hapusData, true);
      }
    });

    await BaseResponse(res, 201, req.result_token, false, "berhasil delete");
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
});

export default CataloguesControllers;
