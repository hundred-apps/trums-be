import express from "express";
import FilesModel from "../models/FilesModel";
import UploadFile from "../libs/HandleUpload";
import { ServicesFiles } from "../services/Files";
import { BaseResponse } from "../libs/BaseRespon";
import { HelperDelete } from "../helper/HelperDelete";
import ps from "../models/PrismaModel";
import { VerifyToken } from "../libs/jwt";

const FilesControllers = express.Router();

const model = FilesModel;

// create
FilesControllers.post(`/file-create`, UploadFile.single("file"), async (req, res) => {
  try {
    var file = await req.file;
    const data = await req.body;

    const dataFile = {
      unique_id: file.filename.split(".")[0],
      filename: file.filename,
      mime_type: file.mimetype,
      filename_original: file.originalname,
      reference: data.reference ?? null,
      reference_id: data.reference_id ?? null,
      type: data.type ?? null,
      image_path: "/files",
    };

    const files = await new ServicesFiles(dataFile);
    const upsert = await ps.$transaction(async (tx) => {
      return await files.upsert(tx);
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
        return await BaseResponse(res, 404, req.result_token, result, "data tidak ditemukan", false);

        return;
      }

      result = find;
    } else {
      const find = await contact.getAll();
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
FilesControllers.post(`/file-delete`, async (req, res) => {
  try {
    var data = await req.body;
    const { result_token } = await req;

    const upsert = await ps.$transaction(async (tx) => {
      for (const e of data) {
        const hapusData = { unique_id: e, created_by: result_token?.unique_id };
        const hapus = await HelperDelete(tx, "files", hapusData, true);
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

// delete
FilesControllers.get(`/files-schedule-delete`, VerifyToken(), async (req, res) => {
  try {
    var data = await req.body;
    const { result_token } = await req;
    const findFIles = await model.findMany({
      where: {
        is_deleted: true,
      },
    });

    if (findFIles.length > 0) {
      for (const e of findFIles) {
        await new ServicesFiles({ unique_id: e.unique_id }).delete();
      }
    }

    await BaseResponse(res, 201, req.result_token, findFIles, "berhasil delete");
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message,
    });
  }
});

export default FilesControllers;
