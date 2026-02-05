import express from "express";
import { VerifyToken } from "../libs/jwt";
import { ServiceTemplateChecklistItem } from "../services/TemplateChecklistItem";
import ps from "../models/PrismaModel";
import { ServiceTemplateChecklistInventory } from "../services/TemplateChecklistInventory";
import { BaseResponse } from "../libs/BaseRespon";
import { HelperDelete } from "../helper/HelperDelete";

const TemplateCheklistInventoryControllers = express.Router();

// create
TemplateCheklistInventoryControllers.post(`/template-checklist-inventory-create`, VerifyToken(), async (req, res) => {
  try {
    let data = await req.body;

    const upsert = await ps.$transaction(async (tx) => {
      const ChecklistInventory = new ServiceTemplateChecklistInventory(data);
      return await ChecklistInventory.upsert(tx);
    });

    await BaseResponse(res, 201, req.result_token, upsert.message);
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message,
    });
  }
});

// read
TemplateCheklistInventoryControllers.get(
  `/template-checklist-inventory-read/:uid?`,
  VerifyToken(),
  async (req, res) => {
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
      const ChecklistInventory = new ServiceTemplateChecklistInventory(data);

      if (uid) {
        const find = await ChecklistInventory.get();

        if (!find) {
          await BaseResponse(res, 404, req.result_token, result, "data tidak ditemukan", false);

          return;
        }

        result = find;
      } else {
        const find = await ChecklistInventory.getAll();
        result = find;
      }

      await BaseResponse(res, 200, req.result_token, result, "berhasil");
    } catch (error) {
      res.status(500).json({
        success: false,
        error: error.message,
      });
    }
  },
);

// delete
TemplateCheklistInventoryControllers.post(`/template-checklist-inventory-delete`, VerifyToken(), async (req, res) => {
  try {
    var data = await req.body;
    const { result_token } = await req;

    const upsert = await ps.$transaction(async (tx) => {
      for (const e of data) {
        const hapusData = { unique_id: e, created_by: result_token?.unique_id };
        const hapus = await HelperDelete(tx, "template_checklist_inventory", hapusData);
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

export default TemplateCheklistInventoryControllers;
