import express from "express";
import { CatalogueExample } from "../services/Catalogues";
import UploadFile from "../libs/HandleUpload";

const CataloguesControllers = express.Router();

// create
CataloguesControllers.post(`/catalogues-create`, UploadFile.any("files"), async (req, res) => {
  try {
    var data = await req.body;
    var files = await req.files;

    data.brand_id ? (data.brand_id = +data.brand_id) : delete data.brand_id;
    data.volume ? (data.volume = +data.volume) : delete data.volume;
    data.berat ? (data.berat = +data.berat) : delete data.berat;

    if (files.length >= 1) {
      data = { ...data, files: files };
    }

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
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message,
    });
  }
});

// read
CataloguesControllers.get(`/catalogues-read/:uid?`, async (req, res) => {
  try {
    const { uid } = await req.params;
    let result;
    const catalogue = new CatalogueExample({ unique_code: uid });

    if (uid) {
      result = await catalogue.getter();

      if (result === null) {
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
      error: error.message,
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
      error: error.message,
    });
  }
});

// delete
CataloguesControllers.delete(`/catalogues-delete/:uid`, async (req, res) => {
  try {
    const { uid } = await req.params;

    const catalogue = new CatalogueExample({ unique_code: uid });

    const hapus = await catalogue.detele();

    if (!hapus.success) {
      return res.status(404).json({
        success: false,
        message: hapus.message,
      });
    }
    res.status(200).json({
      success: true,
      message: "berhasil delete",
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message,
    });
  }
});

export default CataloguesControllers;
