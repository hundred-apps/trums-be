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

const CataloguesControllers = express.Router();

// create
CataloguesControllers.post(`/catalogues-create`, UploadFile.any("files"), VerifyToken(), async (req, res) => {
  try {
    let data = await req.body;
    const files = await req.files;
    const { result_token } = await req;

    data = { ...data, created_by: result_token?.unique_id || "52c4608c2f126708211b9e0a60eaf050" };

    const find = await CataloguesModel.findMany();

    const cekName = find.some((e) => e.name?.toLowerCase() === data.name?.trim().toLowerCase());

    if (cekName) {
      if (data.sn) {
        const cekSn = find.find((e) => e?.sn === data.sn?.trim());

        if (!cekSn) {
          const generateId = await GenerateString();
          data = { ...data, unique_id: generateId };
        } else {
          return res.status(200).json({
            success: true,
            message: "berhasil",
            data: cekSn,
          });
        }
      }
    }

    // Jika ada file, tambahkan file ke dalam data
    if (files?.length >= 1) {
      data = { ...data, files: files };
    }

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

    res.status(201).json({
      success: true,
      message: "berhasil",
      data: upsert.message,
    });
  } catch (error) {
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
        return res.status(404).json({
          success: false,
          message: "data tidak ditemukan",
        });
      }
    } else {
      result = await catalogue.getAll();
    }

    res.status(200).json({
      success: true,
      message: "berhasil",
      data: result,
    });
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
                ],
              },
            },
            {
              location: {
                OR: [
                  { unique_id: { contains: keyword } },
                  { name: { contains: keyword } },
                  { sn: { contains: keyword } },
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
      },
    });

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
    });

    // Transform data
    const catalogueResults = catalogueData.map((item) => ({
      type: "catalogue",
      catalogue_id: item?.unique_id,
      catalogue_name: item?.name,
      sn_number: item?.sn,
      location: "-",
    }));

    const inventoryResults = [];

    for (const item of inventoryData) {
      const result = {
        type: "inventory",
        inventory_id: item?.unique_id,
        quantity: item?.quantity ?? 0,
        catalogue_id: item?.catalogue?.unique_id ?? "-",
        catalogue_name: item.catalogue?.name ?? "-",
        sn_number: item?.sn,
        location_id: item?.location?.unique_id ?? "-",
        location_name: item?.location?.name ?? "-",
        unit_id: item?.unit?.unique_id,
        unit_name: item?.unit?.name ?? "-",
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

    res.status(200).json({
      success: true,
      message: "berhasil",
      current_page: parsedOffset,
      total_page: totalPages,
      total_data: totalData,
      limit: parsedLimit,
      query: paginatedResults, // Ini yang sudah di-paginate dengan benar
    });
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
    const data = await req.body;

    for (const e of data) {
      const catalogue = new CatalogueExample({ unique_id: e });

      const hapus = await catalogue.delete();
    }

    res.status(200).json({
      success: true,
      message: "berhasil delete",
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
});

export default CataloguesControllers;
