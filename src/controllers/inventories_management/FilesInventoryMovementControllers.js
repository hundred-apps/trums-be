import express from "express";
import FilesInventoryMovementModel from "../../models/inventory_management/FilesInventoryMovementModel";
import { ServicesFilesInventoryMovement } from "../../services/inventory_management/FilesInventoryMovement";

const FilesInventoryMovementControllers = express.Router();

const model = FilesInventoryMovementModel;

// create
FilesInventoryMovementControllers.post(`/files-inventory-movement-create`, async (req, res) => {
  try {
    const data = await req.body;

    const create = await model.create({
      data: data,
    });

    res.status(201).json({
      success: true,
      message: "berhasil",
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message,
    });
  }
});

// read
FilesInventoryMovementControllers.get(`/files-inventory-movement-read/:uid?`, async (req, res) => {
  try {
    const { uid } = await req.params;
    var result;

    if (uid) {
      const find = await model.findUnique({
        where: {
          unique_id: uid,
        },
      });

      if (!find) {
        res.status(200).json({
          success: false,
          message: "data tidak ditemukan",
        });
        return;
      }

      result = find;
    } else {
      const find = await model.findMany();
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
FilesInventoryMovementControllers.post(`/files-inventory-movement-delete`, async (req, res) => {
  try {
    const data = await req.body;

    for (const element of data) {
      const fileInven = new ServicesFilesInventoryMovement({ unique_id: element });
      const find = await fileInven.get();
      if (find.success) {
        await fileInven.delete();
      }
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

export default FilesInventoryMovementControllers;
