import express from "express";
import { VerifyToken } from "../libs/jwt";
import { ServiceMaintenanceChecklist } from "../services/MaintenanceChecklist";

const MaintenanceChecklistControllers = express.Router();

// create
MaintenanceChecklistControllers.post(`/maintenance-checklist-create`, VerifyToken(), async (req, res) => {
  try {
    const data = await req.body;

    const maintenance_checklist = new ServiceMaintenanceChecklist(data);
    const create = await maintenance_checklist.upsert();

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
        res.status(200).json({
          success: false,
          message: "data tidak ditemukan",
        });
        return;
      }

      result = find;
    } else {
      const find = await maintenance_checklist.getAll();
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
MaintenanceChecklistControllers.post(`/maintenance-checklist-delete`, VerifyToken(), async (req, res) => {
  try {
    const data = await req.body;

    for (const e of data) {
      const maintenance_checklist = new ServiceMaintenanceChecklist({ unique_id: e });
      const hapus = await maintenance_checklist.delete();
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

export default MaintenanceChecklistControllers;
