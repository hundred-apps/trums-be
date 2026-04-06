import express from "express";
import { ServicesInspection } from "../../services/maintenances_management/Inspection";
import { VerifyToken } from "../../libs/jwt";
import { BaseResponse } from "../../libs/BaseRespon";
import { HelperDelete } from "../../helper/HelperDelete";
import ps from "../../models/PrismaModel";
import UploadFile from "../../libs/HandleUpload";
import { DeleteFiles } from "../../libs/DeleteFiles";
const InspectionControllers = express.Router();

// create
InspectionControllers.post(`/inspection-create`, UploadFile.any("files"), VerifyToken(), async (req, res) => {
  const files = req.files || [];

  let savedFiles = files;

  try {
    var data = await req.body;
    const { result_token } = await req;
    data = { ...data, created_by: result_token?.unique_id || "52c4608c2f126708211b9e0a60eaf050" };

    const rootFiles = []; // files[i]
    const itemFiles = {}; // { itemIdx: [files] }

    for (const f of files) {
      let m;

      if (f.fieldname === "files") {
        rootFiles.push(f);
        continue;
      }

      m = f.fieldname.match(/^files\[(\d+)\]$/);
      if (m) {
        rootFiles.push(f);
        continue;
      }

      // ✅ inspection_item[i][files]
      m = f.fieldname.match(/^inspection_item\[(\d+)\]\[files\]$/);
      if (m) {
        (itemFiles[m[1]] ??= []).push(f);

        continue;
      }
    }

    data.files = rootFiles;

    data.inspection_item = (data.inspection_item || []).map((item, i) => ({
      ...item,
      files: itemFiles[i] || [],
    }));

    const inpection = new ServicesInspection(data);
    const upsert = await inpection.upsert();

    await BaseResponse(res, 201, req.result_token, upsert.message);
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
InspectionControllers.get(`/inspection-read/:uid?`, VerifyToken(), async (req, res) => {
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

    const inspection = new ServicesInspection(data);
    var result;

    if (uid) {
      const find = await inspection.get();

      if (!find) {
        await BaseResponse(res, 404, req.result_token, find, "inspection not found", false);
        return;
      }

      result = find;
    } else {
      const find = await inspection.getAll();
      result = find;
    }

    await BaseResponse(res, 200, req.result_token, result);
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
});

// delete
InspectionControllers.post(`/inspection-delete`, VerifyToken(), async (req, res) => {
  try {
    var data = await req.body;
    const { result_token } = await req;

    const upsert = await ps.$transaction(async (tx) => {
      for (const e of data) {
        const hapusData = { unique_id: e, created_by: result_token?.unique_id };
        const hapus = await HelperDelete(tx, "inspections", hapusData);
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

export default InspectionControllers;
