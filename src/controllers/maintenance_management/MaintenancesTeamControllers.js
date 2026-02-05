import express from "express";
import { ServicesMaintenancesTeam } from "../../services/maintenances_management/MaintenancesTeam";
import { VerifyToken } from "../../libs/jwt";
import { BaseResponse } from "../../libs/BaseRespon";
import { HelperDelete } from "../../helper/HelperDelete";
import ps from "../../models/PrismaModel";

const MaintenancesTeamControllers = express.Router();

// create
MaintenancesTeamControllers.post(`/maintenances-team-create`, VerifyToken(), async (req, res) => {
  try {
    var data = await req.body;
    const { result_token } = await req;
    data = { ...data, created_by: result_token?.unique_id || "52c4608c2f126708211b9e0a60eaf050" };

    const maintenances = new ServicesMaintenancesTeam(data);
    const upsert = await maintenances.upsert();

    await BaseResponse(res, 201, req.result_token, upsert.message);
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
MaintenancesTeamControllers.post(`/maintenances-team-delete`, VerifyToken(), async (req, res) => {
  try {
    var data = await req.body;
    const { result_token } = await req;

    const upsert = await ps.$transaction(async (tx) => {
      for (const e of data) {
        const hapusData = { unique_id: e, created_by: result_token?.unique_id };
        const hapus = await HelperDelete(tx, "maintenances-team", hapusData);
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

export default MaintenancesTeamControllers;
