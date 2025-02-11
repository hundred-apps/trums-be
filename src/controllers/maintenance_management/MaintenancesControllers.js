import express from "express";
import { ServicesMaintenances } from "../../services/maintenances_management/Maintenances";
import { VerifyToken } from "../../libs/jwt";

const MaintenancesControllers = express.Router();

// create
MaintenancesControllers.post(`/maintenances-create`, VerifyToken(), async (req, res) => {
  try {
    var data = await req.body;
    const { result_token } = await req;
    data = { ...data, created_by: result_token?.unique_id || "52c4608c2f126708211b9e0a60eaf050" };

    const maintenances = new ServicesMaintenances(data);
    const upsert = await maintenances.upsert();

    res.status(201).json({
      success: true,
      message: "berhasil",
      data: upsert.message,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
});

// read
MaintenancesControllers.get(`/maintenances-read/:uid?`, VerifyToken(), async (req, res) => {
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

    const maintenances = new ServicesMaintenances(data);
    var result;

    if (uid) {
      const find = await maintenances.get();

      if (!find) {
        res.status(404).json({
          success: false,
          message: "data tidak ditemukan",
        });
        return;
      }

      find.catalogue = find.inspection_item?.inventories?.catalogue ?? null;
      delete find.inspection_item;
      result = find;
    } else {
      const find = await maintenances.getAll();

      for (const e of find.query) {
        e.catalogue = e.inspection_item?.inventories?.catalogue ?? null;
        delete e.inspection_item;
      }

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
      message: error.message,
    });
  }
});

// delete
MaintenancesControllers.delete(`/maintenances-delete`, VerifyToken(), async (req, res) => {
  try {
    const data = await req.body;

    for (const uid of data) {
      const inspection = new ServicesMaintenances({ unique_id: uid });

      const hapus = await inspection.delete();
    }

    res.status(200).json({
      success: true,
      message: "berhasil delete",
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
});

export default MaintenancesControllers;
