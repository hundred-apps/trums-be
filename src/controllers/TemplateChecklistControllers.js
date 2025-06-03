import express from "express";
import { VerifyToken } from "../libs/jwt";
import { ServiceTemplateChecklist } from "../services/TemplateChecklist";

const TemplateChecklistControllers = express.Router();

// create
TemplateChecklistControllers.post(`/template-checklist-create`, VerifyToken(), async (req, res) => {
  try {
    let data = await req.body;
    const { result_token } = await req;

    data = { ...data, created_by: result_token?.unique_id || "52c4608c2f126708211b9e0a60eaf050" };

    const Templatechecklist = new ServiceTemplateChecklist(data);
    const create = await Templatechecklist.upsert();

    res.status(201).json({
      success: true,
      message: "berhasil",
      data: create.message,
    });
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
      unique_id: +uid,
      page,
      limit,
      filter,
    };

    var result;
    const TemplateChecklist = new ServiceTemplateChecklist(data);

    if (uid) {
      const find = await TemplateChecklist.get();

      if (!find) {
        res.status(200).json({
          success: false,
          message: "data tidak ditemukan",
        });
        return;
      }

      result = find;
    } else {
      const find = await TemplateChecklist.getAll();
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
      error: error.message,
    });
  }
});

// delete
TemplateChecklistControllers.post(`/template-checklist-delete`, VerifyToken(), async (req, res) => {
  try {
    const data = await req.body;

    for (const e of data) {
      const TemplateChecklist = new ServiceTemplateChecklist({ unique_id: e });
      const hapus = await TemplateChecklist.delete();
    }

    res.status(200).json({
      success: true,
      message: "berhasil delete",
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message,
    });
  }
});

export default TemplateChecklistControllers;
