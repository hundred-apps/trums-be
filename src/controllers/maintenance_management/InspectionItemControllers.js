import express from "express";
import { ServicesInspectionItem } from "../../services/maintenances_management/InspectionItem";
import { VerifyToken } from "../../libs/jwt";
import ps from "../../models/PrismaModel";
import { BaseResponse } from "../../libs/BaseRespon";
import { HelperDelete } from "../../helper/HelperDelete";
import UploadFile from "../../libs/HandleUpload";
import { DeleteFiles } from "../../libs/DeleteFiles";

const InspectionItemControllers = express.Router();

// create
InspectionItemControllers.post(`/inspection-item-create`, UploadFile.any("files"), VerifyToken(), async (req, res) => {
  const files = req.files || [];
  let savedFiles = files;

  try {
    var data = await req.body;
    const { result_token } = await req;
    data = { ...data, created_by: result_token?.unique_id || "52c4608c2f126708211b9e0a60eaf050" };

    const rootFiles = []; // files[i]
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
    }

    data.files = rootFiles;

    const inpectionItem = new ServicesInspectionItem(data);
    const upsert = await ps.$transaction(async (tx) => {
      return await inpectionItem.upsert(tx);
    });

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
InspectionItemControllers.get(`/inspection-item-read/:uid?`, VerifyToken(), async (req, res) => {
  try {
    const { uid } = await req.params;
    const inspection = new ServicesInspectionItem({ unique_id: uid });
    var result;

    if (uid) {
      const find = await inspection.get();

      if (!find) {
        await BaseResponse(res, 404, req.result_token, result, false);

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
InspectionItemControllers.post(`/inspection-item-delete`, VerifyToken(), async (req, res) => {
  try {
    var data = await req.body;
    const { result_token } = await req;

    const upsert = await ps.$transaction(async (tx) => {
      for (const e of data) {
        const hapusData = { unique_id: e, created_by: result_token?.unique_id };
        const hapus = await HelperDelete(tx, "inspection_item", hapusData);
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

export default InspectionItemControllers;
