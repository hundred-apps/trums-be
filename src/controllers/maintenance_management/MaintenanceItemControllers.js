import express from "express";
import MaintenanceItemModel from "../../models/maintenances/MaintenanceItemModel";
import { ServiceMaintenanceItem } from "../../services/maintenances_management/MaintenanceItem";
import ps from "../../models/PrismaModel";
import { VerifyToken } from "../../libs/jwt";

const MaintenanceItemControllers = express.Router();

const model = MaintenanceItemModel;

// create
MaintenanceItemControllers.post(`/maintenance-item-create`, VerifyToken(), async (req, res) => {
  try {
    var data = await req.body;
    const { result_token } = await req;
    data = { ...data, created_by: result_token?.unique_id || "52c4608c2f126708211b9e0a60eaf050" };

    const maintenance_item = new ServiceMaintenanceItem(data);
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
MaintenanceItemControllers.post(`/maintenance-item-delete`, VerifyToken(), async (req, res) => {
  try {
    const data = await req.body;

    for (const element of data) {
      const item = new ServiceMaintenanceItem({ unique_id: element });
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

export default MaintenanceItemControllers;
