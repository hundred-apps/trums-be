import express from "express";
import { VerifyToken } from "../libs/jwt";
import { ServiceTemplateChecklistItem } from "../services/TemplateChecklistItem";
import ps from "../models/PrismaModel";

const TemplateCheklistItemControllers = express.Router();

// create
TemplateCheklistItemControllers.post(`/template-checklist-item-create`, VerifyToken(), async (req, res) => {
  try {
    let data = await req.body;
    // const { result_token } = await req;

    // data = { ...data, created_by: result_token?.unique_id || "52c4608c2f126708211b9e0a60eaf050" };

    const upsert = await ps.$transaction(async (tx) => {
      const ChecklistItem = new ServiceTemplateChecklistItem(data);
      return await ChecklistItem.upsert(tx);
    });

    res.status(201).json({
      success: true,
      message: "berhasil",
      data: upsert.message,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message,
    });
  }
});

// read
TemplateCheklistItemControllers.get(`/template-checklist-item-read/:uid?`, VerifyToken(), async (req, res) => {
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
    const ChecklistItem = new ServiceTemplateChecklistItem(data);

    if (uid) {
      const find = await ChecklistItem.get();

      if (!find) {
        res.status(200).json({
          success: false,
          message: "data tidak ditemukan",
        });
        return;
      }

      result = find;
    } else {
      const find = await ChecklistItem.getAll();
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
TemplateCheklistItemControllers.post(`/template-checklist-item-delete`, VerifyToken(), async (req, res) => {
  try {
    const data = await req.body;

    for (const e of data) {
      const ChecklistItem = new ServiceTemplateChecklistItem({ unique_id: e });
      const hapus = await ChecklistItem.delete();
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

export default TemplateCheklistItemControllers;
