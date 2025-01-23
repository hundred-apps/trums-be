import express from "express";
import { GenerateMd5 } from "../../libs/HandleGenerate";
import { ServicesMaintenancesTeamMember } from "../../services/maintenances_management/MaintenancesTeamMember";

const MaintenancesTeamMemberControllers = express.Router();

// create
MaintenancesTeamMemberControllers.post(`/maintenances-team-member-create`, async (req, res) => {
  try {
    var data = await req.body;
    const { result_token } = await req;
    data = { ...data, created_by: result_token?.unique_id || "6e4de569e4c7e869ea3a9c9de128148a" };

    if (!data.unique_id) {
      const generateId = await GenerateMd5(`${data.team_id}-${data.pic_id}`);
      data = { ...data, unique_id: generateId };
    }

    const maintenances_team_member = new ServicesMaintenancesTeamMember(data);

    const upsert = await maintenances_team_member.upsert();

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
MaintenancesTeamMemberControllers.get(`/maintenances-team-member-read/:uid?`, async (req, res) => {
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

// update
MaintenancesTeamMemberControllers.put(`/maintenances-team-member-update/:uid`, async (req, res) => {
  try {
    const { uid } = await req.params;
    const data = await req.body;

    const update = await model.update({
      where: {
        unique_id: uid,
      },
      data: data,
    });

    res.status(200).json({
      success: true,
      message: "berhasil update",
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
});

// delete
MaintenancesTeamMemberControllers.delete(`/maintenances-team-member-delete/:uid`, async (req, res) => {
  try {
    const { uid } = await req.params;
    const maintenances_team_member = new ServicesMaintenancesTeamMember({ unique_id: uid });

    const hapus = await maintenances_team_member.delete();

    if (!hapus.success) {
      res.status(404).json({
        success: false,
        message: "data tidak ditemukan",
      });
      return;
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
