import express from "express";
import { ServicesMaintenancesTeam } from "../../services/maintenances_management/MaintenancesTeam";
import { VerifyToken } from "../../libs/jwt";

const MaintenancesTeamControllers = express.Router();

// create
MaintenancesTeamControllers.post(`/maintenances-team-create`, VerifyToken(), async (req, res) => {
  try {
    var data = await req.body;
    const { result_token } = await req;
    data = { ...data, created_by: result_token?.unique_id || "52c4608c2f126708211b9e0a60eaf050" };

    const maintenances = new ServicesMaintenancesTeam(data);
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
MaintenancesTeamControllers.get(`/maintenances-team-read/:uid?`, VerifyToken(), async (req, res) => {
  try {
    const { uid } = await req.params;
    const inspection = new ServicesMaintenancesTeam({ unique_id: uid });
    var result;

    if (uid) {
      const find = await inspection.get();

      if (!find) {
        res.status(404).json({
          success: false,
          message: "data tidak ditemukan",
        });
        return;
      }

      result = find;
    } else {
      const find = await inspection.getAll();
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
MaintenancesTeamControllers.delete(`/maintenances-team-delete`, VerifyToken(), async (req, res) => {
  try {
    const data = await req.body;

    for (const uid of data) {
      const inspection = new ServicesMaintenancesTeam({ unique_id: uid });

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

export default MaintenancesTeamControllers;
