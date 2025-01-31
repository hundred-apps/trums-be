import express from "express";
import { CatalogueExample } from "../services/Catalogues";
import UploadFile from "../libs/HandleUpload";
import CekUserAgent from "../libs/CekUserAgent";
import { GenerateMd5, GenerateString } from "../libs/HandleGenerate";
import { VerifyToken } from "../libs/jwt";
import { DeleteFiles } from "../libs/DeleteFiles";
import CataloguesModel from "../models/CataloguesModel";
import { handleColumn, search } from "../libs/HandleSearch";

const CataloguesControllers = express.Router();

// create
CataloguesControllers.post(`/catalogues-create`, UploadFile.any("files"), async (req, res) => {
  try {
    let data = await req.body;
    const files = await req.files;
    const { result_token } = await req;

    // Menambahkan created_by ke dalam data
    data = { ...data, created_by: result_token?.unique_id || "6e4de569e4c7e869ea3a9c9de128148a" };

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
    if (files.length >= 1) {
      data = { ...data, files: files };
    }

    // Jika katalog belum ada dan unique_id belum di-generate, buat unique_id baru
    if (!data.unique_id) {
      data = { ...data, unique_id: await GenerateString() };
    }

    // Membuat instance katalog dan melakukan upsert
    const catalogue = new CatalogueExample(data);
    const upsert = await catalogue.upsert();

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

// SEARCH
CataloguesControllers.post(`/search`, async (req, res) => {
  try {
    const { table, keyword, column, sort, limit, offset } = req.body;
    const skip = (+offset - 1) * +limit;

    const HandleSearch = await search(table, keyword, column, sort, skip, +limit);

    // console.log(JSON.stringify(HandleSearch, null, 2));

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
CataloguesControllers.delete(`/catalogues-delete/:uid`, async (req, res) => {
  try {
    const { uid } = await req.params;

    const catalogue = new CatalogueExample({ unique_id: uid });

    const hapus = await catalogue.delete();

    if (!hapus.success) {
      return res.status(404).json({
        success: false,
        message: hapus.message,
      });
    }

    if (hapus.message.file_catalogues.length >= 1) {
      for (const e of hapus.message.file_catalogues) {
        const deleteImages = await DeleteFiles(e.filename);
      }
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
