import express from "express";
import { ServiceMaintenanceItem } from "../../services/maintenances_management/MaintenanceItem";
import ps from "../../models/PrismaModel";
import { VerifyToken } from "../../libs/jwt";
import { BaseResponse } from "../../libs/BaseRespon";
import { HelperDelete } from "../../helper/HelperDelete";
import UploadFile from "../../libs/HandleUpload";
import { DeleteFiles } from "../../libs/DeleteFiles";

const MaintenanceItemControllers = express.Router();

// create
MaintenanceItemControllers.post(
  `/maintenance-item-create`,
  UploadFile.any("files"),
  VerifyToken(),
  async (req, res) => {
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

      const maintenance_item = new ServiceMaintenanceItem(data);
      const upsert = await ps.$transaction(async (tx) => {
        return await maintenance_item.upsert(tx);
      });

      await BaseResponse(res, 201, req.result_token, upsert, "berhasil");
    } catch (error) {
      if (savedFiles && savedFiles?.length >= 1) {
        for (const filePath of savedFiles) {
          await DeleteFiles(filePath.filename);
        }
      }

      res.status(500).json({
        success: false,
        error: error.message,
      });
    }
  },
);

// read
MaintenanceItemControllers.get(`/maintenance-item-read/:uid?`, VerifyToken(), async (req, res) => {
  try {
    const { uid } = await req.params;
    const { page = 1, limit = 10 } = req.query;
    const filter = req.body;
    var result;

    const data = {
      unique_id: uid,
      page,
      limit,
      filter,
    };
    const jobs = new ServiceMaintenanceItem(data);

    if (uid) {
      const find = await jobs.get();

      if (!find) {
        return await BaseResponse(res, 404, req.result_token, result, "data tidak ditemukan", false);
      }

      result = find;
    } else {
      const find = await jobs.getAll();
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

// delete
MaintenanceItemControllers.post(`/maintenance-item-delete`, VerifyToken(), async (req, res) => {
  try {
    var data = await req.body;
    const { result_token } = await req;

    const upsert = await ps.$transaction(async (tx) => {
      for (const e of data) {
        const hapusData = { unique_id: e, created_by: result_token?.unique_id };
        const hapus = await HelperDelete(tx, "maintenance_item", hapusData);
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

export default MaintenanceItemControllers;
