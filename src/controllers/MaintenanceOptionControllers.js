import express from "express";
import { VerifyToken } from "../libs/jwt";
import { ServiceMaintenanceOptions } from "../services/MaintenanceOptions";
import { BaseResponse } from "../libs/BaseRespon";

const MaintenanceOptionControllers = express.Router();

// create
MaintenanceOptionControllers.post(`/maintenance-option-create`, VerifyToken(), async (req, res) => {
  try {
    const data = await req.body;

    const maintenance_option = new ServiceMaintenanceOptions(data);
    const create = await maintenance_option.upsert();

    await BaseResponse(res, 201, req.result_token, create.message, "berhasil");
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
        return await BaseResponse(res, 404, req.result_token, result, "data tidak ditemukan", false);

        return;
      }

      result = find;
    } else {
      const find = await maintenance_option.getAll();
      result = find;
    }

    await BaseResponse(res, 200, req.result_token, result);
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

    await BaseResponse(res, 201, req.result_token, false, "berhasil delete");
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message,
    });
  }
});

export default MaintenanceOptionControllers;
