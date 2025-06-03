import express from "express";
import { VerifyToken } from "../libs/jwt";
import { ServiceTemplateChecklistItem } from "../services/TemplateChecklistItem";
import ps from "../models/PrismaModel";
import { ServiceTemplateChecklistInventory } from "../services/TemplateChecklistInventory";

const TemplateCheklistInventoryControllers = express.Router();

// create
TemplateCheklistInventoryControllers.post(`/template-checklist-inventory-create`, VerifyToken(), async (req, res) => {
  try {
    let data = await req.body;

    const upsert = await ps.$transaction(async (tx) => {
      const ChecklistInventory = new ServiceTemplateChecklistInventory(data);
      return await ChecklistInventory.upsert(tx);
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
          res.status(200).json({
            success: false,
            message: "data tidak ditemukan",
          });
          return;
        }

        result = find;
      } else {
        const find = await ChecklistInventory.getAll();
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
  }
);

// delete
TemplateCheklistInventoryControllers.post(`/template-checklist-inventory-delete`, VerifyToken(), async (req, res) => {
  try {
    const data = await req.body;

    for (const e of data) {
      const ChecklistInventory = new ServiceTemplateChecklistInventory({ unique_id: e });
      const hapus = await ChecklistInventory.delete();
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

export default TemplateCheklistInventoryControllers;
