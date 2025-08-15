import express from "express";
import { ServicesInspectionItem } from "../../services/maintenances_management/InspectionItem";
import { VerifyToken } from "../../libs/jwt";
import ps from "../../models/PrismaModel";

const InspectionItemControllers = express.Router();

// create
InspectionItemControllers.post(`/inspection-item-create`, VerifyToken(), async (req, res) => {
  try {
    var data = await req.body;
    const { result_token } = await req;
    data = { ...data, created_by: result_token?.unique_id || "52c4608c2f126708211b9e0a60eaf050" };

    const inpectionItem = new ServicesInspectionItem(data);
    const upsert = await ps.$transaction(async (tx) => {
      return await inpectionItem.upsert(tx);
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
InspectionItemControllers.get(`/inspection-item-read/:uid?`, VerifyToken(), async (req, res) => {
  try {
    const { uid } = await req.params;
    const inspection = new ServicesInspectionItem({ unique_id: uid });
    var result;

    if (uid) {
      const find = await inspection.get();

      if (!find) {
        res.status(404).json({
          success: false,
          message: "data tidak ditemukan",
        });
        return;
      }

      result = find;
    } else {
      const find = await inspection.getAll();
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
InspectionItemControllers.post(`/inspection-item-delete`, VerifyToken(), async (req, res) => {
  try {
    const data = await req.body;

    for (const uid of data) {
      const inspection = new ServicesInspectionItem({ unique_id: uid });

      const hapus = await inspection.delete();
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

export default InspectionItemControllers;
