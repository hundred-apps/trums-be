import express from "express";
import { VerifyToken } from "../libs/jwt";
import { ServiceTemplateChecklist } from "../services/TemplateChecklist";
import { BaseResponse } from "../libs/BaseRespon";
import { HelperDelete } from "../helper/HelperDelete";
import ps from "../models/PrismaModel";

const TemplateChecklistControllers = express.Router();

// create
TemplateChecklistControllers.post(`/template-checklist-create`, VerifyToken(), async (req, res) => {
  try {
    let data = await req.body;
    const { result_token } = await req;

    data = { ...data, created_by: result_token?.unique_id || "52c4608c2f126708211b9e0a60eaf050" };

    const Templatechecklist = new ServiceTemplateChecklist(data);
    const create = await Templatechecklist.upsert();

    await BaseResponse(res, 201, req.result_token, create.message, "berhasil");
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message,
    });
  }
});

// read
TemplateChecklistControllers.get(`/template-checklist-read/:uid?`, VerifyToken(), async (req, res) => {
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
    const TemplateChecklist = new ServiceTemplateChecklist(data);

    if (uid) {
      const find = await TemplateChecklist.get();

      if (!find) {
        return await BaseResponse(res, 404, req.result_token, result, "data tidak ditemukan", false);

        return;
      }

      result = find;
    } else {
      const find = await TemplateChecklist.getAll();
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
TemplateChecklistControllers.post(`/template-checklist-delete`, VerifyToken(), async (req, res) => {
  try {
    var data = await req.body;
    const { result_token } = await req;

    const upsert = await ps.$transaction(async (tx) => {
      for (const e of data) {
        const hapusData = { unique_id: e, created_by: result_token?.unique_id };
        const hapus = await HelperDelete(tx, "template_checklist", hapusData);
      }
    });

    await BaseResponse(res, 201, req.result_token, false, "berhasil delete");
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message,
    });
  }
});

export default TemplateChecklistControllers;
