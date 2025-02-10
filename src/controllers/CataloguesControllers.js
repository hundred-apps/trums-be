import express from "express";
import { CatalogueExample } from "../services/Catalogues";
import UploadFile from "../libs/HandleUpload";
import CekUserAgent from "../libs/CekUserAgent";
import { GenerateString } from "../libs/HandleGenerate";
import CataloguesModel from "../models/CataloguesModel";
import { search } from "../libs/HandleSearch";
import ps from "../models/PrismaModel";
import InventoriesModel from "../models/inventory_management/InventoriesModel";

const CataloguesControllers = express.Router();

// create
CataloguesControllers.post(`/catalogues-create`, UploadFile.any("files"), async (req, res) => {
  try {
    let data = await req.body;
    const files = await req.files;
    const { result_token } = await req;

    // Menambahkan created_by ke dalam data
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
CataloguesControllers.get(`/catalogues-read/:uid?`, async (req, res) => {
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
CataloguesControllers.post(`/catalogues-read-location`, async (req, res) => {
  try {
    const { limit = 10 } = req.query;
    const { keyword, location, offset } = req.body;

    const skip = (offset - 1) * limit;

    const totalInventory = await InventoriesModel.count({
      where: {
        AND: [{ catalogue: { name: { contains: keyword } } }, { location: { name: { contains: location } } }],
      },
    });

    const totalCatalogue = await CataloguesModel.count({
      where: {
        OR: [
          { name: { contains: keyword } },
          { unique_code: { contains: keyword } },
          { brand: { name: { contains: keyword } } },
        ],
        inventories_catalogue: { none: {} },
      },
    });

    // Total keseluruhan data
    const totalData = totalInventory + totalCatalogue;
    const totalPages = Math.ceil(totalData / limit);

    // Ambil data dengan gabungan kedua tabel
    const inventoryData = await InventoriesModel.findMany({
      where: {
        AND: [{ catalogue: { name: { contains: keyword } } }, { location: { name: { contains: location } } }],
      },
      include: {
        catalogue: true,
        location: true,
      },
    });

    const catalogueData = await CataloguesModel.findMany({
      where: {
        OR: [
          { name: { contains: keyword } },
          { unique_code: { contains: keyword } },
          { brand: { name: { contains: keyword } } },
        ],
        inventories_catalogue: { none: {} },
      },
      include: {
        brand: true,
        bill_item: true,
        order_item: true,
        purchase_order_item: true,
        tax_item: true,
        inventories_catalogue: true,
        inventories_location: true,
        invoice_item: true,
        item_request: true,
        offer_item_vendor: true,
        file_catalogues: true,
      },
    });

    // Gabungkan data inventory dan catalogue lalu potong berdasarkan `skip` dan `limit`
    let combinedData = [...inventoryData, ...catalogueData];
    combinedData = combinedData.slice(skip, skip + parseInt(limit));

    res.status(200).json({
      success: true,
      message: "berhasil",
      currentPage: parseInt(offset),
      total_page: totalPages,
      total_data: totalData,
      query: combinedData,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
});

// SEARCH
CataloguesControllers.post(`/search`, async (req, res) => {
  try {
    const { table, keyword, column, sort, limit, offset } = req.body;
    const skip = (+offset - 1) * +limit;

    const HandleSearch = await search(table, keyword, column, sort, skip, +limit);

    if (!HandleSearch) {
      return res.status(500).json({
        success: false,
        message: "table not found",
      });
    }

    res.status(200).json({
      success: true,
      currentPage: +offset,
      total_page: Math.ceil(HandleSearch.total / +limit),
      total_data: HandleSearch.total,
      data: HandleSearch.result,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
});

// update
CataloguesControllers.put(`/catalogues-update/:uid`, async (req, res) => {
  try {
    const { uid } = await req.params;
    const data = await req.body;

    const update = await model.update({
      where: {
        id: uid,
      },
      data: data,
    });

    res.status(200).json({
      success: true,
      message: "berhasil update",
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
});

// delete
CataloguesControllers.delete(`/catalogues-delete`, async (req, res) => {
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
