import express from "express";
import { ServicesMaintenances } from "../../services/maintenances_management/Maintenances";
import { VerifyToken } from "../../libs/jwt";
import { BaseResponse } from "../../libs/BaseRespon";
import { HelperDelete } from "../../helper/HelperDelete";
import ps from "../../models/PrismaModel";

const MaintenancesControllers = express.Router();

// create
MaintenancesControllers.post(`/maintenances-create`, VerifyToken(), async (req, res) => {
  try {
    var data = await req.body;
    const { result_token } = await req;
    data = { ...data, created_by: result_token?.unique_id || "52c4608c2f126708211b9e0a60eaf050" };

    const maintenances = new ServicesMaintenances(data);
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
        await BaseResponse(res, 404, req.result_token, result, false);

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

    await BaseResponse(res, 200, req.result_token, result);
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
});

// delete
MaintenancesControllers.post(`/maintenances-delete`, VerifyToken(), async (req, res) => {
  try {
    var data = await req.body;
    const { result_token } = await req;

    const upsert = await ps.$transaction(async (tx) => {
      for (const e of data) {
        const hapusData = { unique_id: e, created_by: result_token?.unique_id };
        const hapus = await HelperDelete(tx, "maintenances", hapusData);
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

export default MaintenancesControllers;
