import express from "express";
import ps from "../../models/PrismaModel";
import { VerifyToken } from "../../libs/jwt";
import { ServiceMaintenanceJobs } from "../../services/maintenances_management/MaintenanceJobs";
import MaintenanceJobsModel from "../../models/maintenances/MaintenanceJobsModel";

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

    res.status(201).json({
      success: true,
      message: "berhasil",
      data: upsert,
    });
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
        res.status(200).json({
          success: false,
          message: "data tidak ditemukan",
        });
        return;
      }

      result = find;
    } else {
      const find = await jobs.getAll();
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

// delete
MaintenanceJobsControllers.post(`/maintenance-jobs-delete`, VerifyToken(), async (req, res) => {
  try {
    const data = await req.body;

    for (const element of data) {
      const item = new ServiceMaintenanceJobs({ unique_id: element });
      await item.delete();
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

export default MaintenanceJobsControllers;
