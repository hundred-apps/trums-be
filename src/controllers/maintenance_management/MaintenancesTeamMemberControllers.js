import express from "express";
import { ServicesMaintenancesTeamMember } from "../../services/maintenances_management/MaintenancesTeamMember";
import { VerifyToken } from "../../libs/jwt";
import ps from "../../models/PrismaModel";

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
MaintenancesTeamMemberControllers.get(`/maintenances-team-member-read/:uid?`, VerifyToken(), async (req, res) => {
  try {
    const { uid } = await req.params;
    const maintenances_team_member = new ServicesMaintenancesTeamMember({ unique_id: uid });
    var result;

    if (uid) {
      const find = await maintenances_team_member.get();

      if (!find) {
        res.status(404).json({
          success: false,
          message: "data tidak ditemukan",
        });
        return;
      }

      result = find;
    } else {
      const find = await maintenances_team_member.getAll();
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
MaintenancesTeamMemberControllers.post(`/maintenances-team-member-delete`, VerifyToken(), async (req, res) => {
  try {
    const data = await req.body;

    for (const uid of data) {
      const maintenances_team_member = new ServicesMaintenancesTeamMember({ unique_id: uid });

      const hapus = await maintenances_team_member.delete();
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

export default MaintenancesTeamMemberControllers;
