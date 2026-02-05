import express from "express";
import { ServicesMaintenancesTeamMember } from "../../services/maintenances_management/MaintenancesTeamMember";
import { VerifyToken } from "../../libs/jwt";
import ps from "../../models/PrismaModel";
import { BaseResponse } from "../../libs/BaseRespon";
import { HelperDelete } from "../../helper/HelperDelete";

const MaintenancesTeamMemberControllers = express.Router();

// create
MaintenancesTeamMemberControllers.post(`/maintenances-team-member-create`, VerifyToken(), async (req, res) => {
  try {
    var data = await req.body;
    const { result_token } = await req;
    data = { ...data, created_by: result_token?.unique_id || "52c4608c2f126708211b9e0a60eaf050" };

    const maintenances_team_member = new ServicesMaintenancesTeamMember(data);
    const upsert = await ps.$transaction(async (tx) => {
      return await maintenances_team_member.upsert(tx);
    });

    await BaseResponse(res, 201, req.result_token, upsert.message);
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
});

// read
MaintenancesTeamMemberControllers.get(`/maintenances-team-member-read/:uid?`, VerifyToken(), async (req, res) => {
  try {
    const { uid } = await req.params;
    const maintenances_team_member = new ServicesMaintenancesTeamMember({ unique_id: uid });
    var result;

    if (uid) {
      const find = await maintenances_team_member.get();

      if (!find) {
        await BaseResponse(res, 404, req.result_token, result, false);

        return;
      }

      result = find;
    } else {
      const find = await maintenances_team_member.getAll();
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
MaintenancesTeamMemberControllers.post(`/maintenances-team-member-delete`, VerifyToken(), async (req, res) => {
  try {
    var data = await req.body;
    const { result_token } = await req;

    const upsert = await ps.$transaction(async (tx) => {
      for (const e of data) {
        const hapusData = { unique_id: e, created_by: result_token?.unique_id };
        const hapus = await HelperDelete(tx, "maintenances-team-member", hapusData);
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

export default MaintenancesTeamMemberControllers;
