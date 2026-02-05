import express from "express";
import ps from "../../models/PrismaModel";
import { VerifyToken } from "../../libs/jwt";
import { ServiceMaintenanceJobs } from "../../services/maintenances_management/MaintenanceJobs";
import MaintenanceJobsModel from "../../models/maintenances/MaintenanceJobsModel";
import { BaseResponse } from "../../libs/BaseRespon";
import { HelperDelete } from "../../helper/HelperDelete";

const MaintenanceJobsControllers = express.Router();

const model = MaintenanceJobsModel;

// create
MaintenanceJobsControllers.post(`/maintenance-jobs-create`, VerifyToken(), async (req, res) => {
  try {
    var data = await req.body;
    const { result_token } = await req;
    data = { ...data, created_by: result_token?.unique_id || "52c4608c2f126708211b9e0a60eaf050" };

    const maintenance_item = new ServiceMaintenanceJobs(data);
    const upsert = await ps.$transaction(async (tx) => {
      return await maintenance_item.upsert(tx);
    });

    await BaseResponse(res, 201, req.result_token, upsert, "berhasil");
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message,
    });
  }
});

// read
MaintenanceJobsControllers.get(`/maintenance-jobs-read/:uid?`, VerifyToken(), async (req, res) => {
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
    const jobs = new ServiceMaintenanceJobs(data);

    if (uid) {
      const find = await jobs.get();

      if (!find) {
        return await BaseResponse(res, 404, req.result_token, result, "data tidak ditemukan", false);

        return;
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
MaintenanceJobsControllers.post(`/maintenance-jobs-delete`, VerifyToken(), async (req, res) => {
  try {
    var data = await req.body;
    const { result_token } = await req;

    const upsert = await ps.$transaction(async (tx) => {
      for (const e of data) {
        const hapusData = { unique_id: e, created_by: result_token?.unique_id };
        const hapus = await HelperDelete(tx, "maintenance_jobs", hapusData);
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

export default MaintenanceJobsControllers;
