import express from "express";
import { VerifyToken } from "../libs/jwt";
import { ServiceMaintenanceChecklist } from "../services/MaintenanceChecklist";
import { BaseResponse } from "../libs/BaseRespon";
import { HelperDelete } from "../helper/HelperDelete";
import ps from "../models/PrismaModel";

const MaintenanceChecklistControllers = express.Router();

// create
MaintenanceChecklistControllers.post(`/maintenance-checklist-create`, VerifyToken(), async (req, res) => {
  try {
    const data = await req.body;

    const maintenance_checklist = new ServiceMaintenanceChecklist(data);
    const create = await maintenance_checklist.upsert();

    await BaseResponse(res, 201, req.result_token, create.message, "berhasil");
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message,
    });
  }
});

// read
MaintenanceChecklistControllers.get(`/maintenance-checklist-read/:uid?`, VerifyToken(), async (req, res) => {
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
    const maintenance_checklist = new ServiceMaintenanceChecklist(data);

    if (uid) {
      const find = await maintenance_checklist.get();

      if (!find) {
        return await BaseResponse(res, 404, req.result_token, result, "data tidak ditemukan", false);
      }

      result = find;
    } else {
      const find = await maintenance_checklist.getAll();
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
MaintenanceChecklistControllers.post(`/maintenance-checklist-delete`, VerifyToken(), async (req, res) => {
  try {
    var data = await req.body;
    const { result_token } = await req;

    const upsert = await ps.$transaction(async (tx) => {
      for (const e of data) {
        const hapusData = { unique_id: e, created_by: result_token?.unique_id };
        const hapus = await HelperDelete(tx, "maintenance-checklist", hapusData, true);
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

export default MaintenanceChecklistControllers;
