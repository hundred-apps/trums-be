import express from "express";
import { ServicesDepartements } from "../services/human_capital/Departements";
import { VerifyToken } from "../libs/jwt";
import { BaseResponse } from "../libs/BaseRespon";

const DepartementsControllers = express.Router();

// create
DepartementsControllers.post(`/departement-create`, VerifyToken(), async (req, res) => {
  try {
    var data = await req.body;
    const { result_token } = await req;

    data = { ...data, created_by: result_token?.unique_id || "52c4608c2f126708211b9e0a60eaf050" };

    const departement = new ServicesDepartements(data);
    const upsert = await departement.upsert();

    await BaseResponse(res, 201, req.result_token, upsert.message);
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
});

// read
DepartementsControllers.get(`/departement-read/:uid?`, VerifyToken(), async (req, res) => {
  try {
    const { uid } = await req.params;
    const departement = new ServicesDepartements({ unique_id: uid });
    var result;

    if (uid) {
      const find = await departement.get();

      if (!find) {
        return await BaseResponse(res, 404, req.result_token, result, "data tidak ditemukan", false);

        return;
      }

      result = find;
    } else {
      const find = await departement.getAll();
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
DepartementsControllers.post(`/departement-delete`, VerifyToken(), async (req, res) => {
  try {
    const data = await req.body;

    for (const e of data) {
      const departement = new ServicesDepartements({ unique_id: e });

      const hapus = await departement.delete();
    }

    await BaseResponse(res, 201, req.result_token, false, "berhasil delete");
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
});

export default DepartementsControllers;
