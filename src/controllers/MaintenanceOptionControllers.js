import express from "express";
import { VerifyToken } from "../libs/jwt";
import { ServiceMaintenanceOptions } from "../services/MaintenanceOptions";

const MaintenanceOptionControllers = express.Router();

// create
MaintenanceOptionControllers.post(`/maintenance-option-create`, VerifyToken(), async (req, res) => {
  try {
    const data = await req.body;

    const maintenance_option = new ServiceMaintenanceOptions(data);
    const create = await maintenance_option.upsert();

    res.status(201).json({
      success: true,
      message: "berhasil",
      data: create.message,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message,
    });
  }
});

// read
MaintenanceOptionControllers.get(`/maintenance-option-read/:uid?`, VerifyToken(), async (req, res) => {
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
    const maintenance_option = new ServiceMaintenanceOptions(data);

    if (uid) {
      const find = await maintenance_option.get();

      if (!find) {
        res.status(200).json({
          success: false,
          message: "data tidak ditemukan",
        });
        return;
      }

      result = find;
    } else {
      const find = await maintenance_option.getAll();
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
MaintenanceOptionControllers.post(`/maintenance-option-delete`, VerifyToken(), async (req, res) => {
  try {
    const data = await req.body;

    for (const e of data) {
      const maintenance_option = new ServiceMaintenanceOptions({ unique_id: e });
      const hapus = await maintenance_option.delete();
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

export default MaintenanceOptionControllers;
