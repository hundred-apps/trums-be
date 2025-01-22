import express from "express";
import { CatalogueExample } from "../services/Catalogues";
import UploadFile from "../libs/HandleUpload";
import CekUserAgent from "../libs/CekUserAgent";
import { GenerateMd5, GenerateString } from "../libs/HandleGenerate";
import { VerifyToken } from "../libs/jwt";
import { DeleteFiles } from "../libs/DeleteFiles";
import CataloguesModel from "../models/CataloguesModel";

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

    // Jika request datang dari browser, generate unique_id
    if (!data.unique_id) {
      const generateId = await GenerateString();

      data = { ...data, unique_id: generateId };
    }

    // Jika ada file, tambahkan file ke dalam data
    if (!files || files.length >= 1) {
      data = { ...data, files: files };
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
    let result;
    const catalogue = new CatalogueExample({ unique_id: uid });

    if (uid) {
      result = await catalogue.get();

      if (!result) {
        return res.status(404).json({
          success: false,
          message: "data tidak ditemukan",
        });
      }

      // catalogue.price = 1000;

      // catalogue.berat = 100;

      // catalogue.save();

      // console.log(catalogue);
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

    const hapus = await catalogue.detele();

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
