import express from "express";
import FilesInventoryModel from "../../models/inventory_management/FilesInventoryModel";
import { VerifyToken } from "../../libs/jwt";
import { FilesInventory } from "../../services/inventory_management/FilesInventory";
import UploadFile from "../../libs/HandleUpload";
import ps from "../../models/PrismaModel";

const FilesInventoryControllers = express.Router();

// create
FilesInventoryControllers.post(
  `/files-inventories-create`,
  VerifyToken(),
  UploadFile.any("files"),
  async (req, res) => {
    try {
      const data = await req.body;
      const files = await req.files;

      if (files?.length >= 1) {
        for (const element of files) {
          const dat = {
            unique_id: element.filename.split(".")[0],
            inventory_id: data.inventory_id,
            filename: element.filename,
            filename_original: element.originalname,
            mime_type: element.mimetype,
            image_path: "/files",
          };

          const inventoryDoc = new FilesInventory(dat);
          const upsert = await inventoryDoc.upsert(ps);
        }
      }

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
  }
);

// read
FilesInventoryControllers.get(`/files-inventories-read/:uid?`, async (req, res) => {
  try {
    const { uid } = await req.params;
    var result;
    let unique_id;
    if (uid) unique_id = uid;

    const Getfiles = new FilesInventory({ unique_id });

    if (uid) {
      const Get = await Getfiles.get();

      if (!Get) {
        res.status(200).json({
          success: false,
          message: "data tidak ditemukan",
        });
        return;
      }

      result = Get;
    } else {
      const Get = await Getfiles.getAll();

      result = Get;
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
FilesInventoryControllers.post(`/files-inventories-delete/`, VerifyToken(), async (req, res) => {
  try {
    const data = await req.body;

    for (const e of data) {
      const files = new FilesInventory({ unique_id: e });

      const hapus = await files.delete();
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

export default FilesInventoryControllers;
