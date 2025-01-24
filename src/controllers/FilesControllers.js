import express from "express";
import FilesModel from "../models/FilesModel";
import UploadFile from "../libs/HandleUpload";
import { ServicesFiles } from "../services/Files";

const FilesControllers = express.Router();

const model = FilesModel;

// create
FilesControllers.post(`/file-create`, UploadFile.single("file"), async (req, res) => {
  try {
    var file = await req.file;

    const data = {
      unique_id: file.filename.split(".")[0],
      filename: file.filename,
      mime_type: file.mimetype,
      image_path: "/files",
    };

    const files = await new ServicesFiles(data);
    const upsert = await files.upsert();

    res.status(201).json({
      success: true,
      message: "berhasil",
      data: upsert.message,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message,
    });
  }
});

// read
FilesControllers.get(`/file-read/:uid?`, async (req, res) => {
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
    const contact = await new ServicesFiles(data);

    if (uid) {
      const find = await contact.get();

      if (!find) {
        res.status(200).json({
          success: false,
          message: "data tidak ditemukan",
        });
        return;
      }

      result = find;
    } else {
      const find = await contact.getAll();
      result = find;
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
FilesControllers.put(`/file-update/:uid`, async (req, res) => {
  try {
    const { uid } = await req.params;
    const data = await req.body;

    const update = await model.update({
      where: {
        unique_id: uid,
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
FilesControllers.delete(`/file-delete/:uid?`, async (req, res) => {
  try {
    const { uid } = await req.params;
    const { is_catalogue } = await req.query;
    const data = await req.body;

    if (+is_catalogue === 1) {
      for (const e of data.files) {
        const uid = { unique_id: e };
        const files = await new ServicesFiles(uid);
        await files.deleteFileCatalogue();
      }
    } else {
      const file = await new ServicesFiles({ unique_id: uid });

      const hapus = await file.delete();

      if (!hapus.success) {
        return res.status(404).json({
          success: false,
          message: hapus.message,
        });
      }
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

export default FilesControllers;
