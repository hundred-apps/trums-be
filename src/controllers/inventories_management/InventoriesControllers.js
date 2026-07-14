import express from "express";
import { ServicesInventories } from "../../services/inventory_management/Inventories";
import { VerifyToken } from "../../libs/jwt";
import ps from "../../models/PrismaModel";
import UploadFile from "../../libs/HandleUpload";
import { HelperDelete } from "../../libs/HelperDelete";

const InventoriesControllers = express.Router();

// create
InventoriesControllers.post(`/inventories-create`, VerifyToken(), UploadFile.any("files"), async (req, res) => {
  try {
    var data = await req.body;
    const files = await req.files;
    const { result_token } = await req;

    data.created_by = result_token?.unique_id || "52c4608c2f126708211b9e0a60eaf050";

    if (files?.length >= 1) {
      data = { ...data, files: files };
    }

    const inventory = new ServicesInventories(data);
    const upsert = await ps.$transaction(async (tx) => {
      return await inventory.upsert(tx);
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
InventoriesControllers.get(`/inventories-read/:uid?`, VerifyToken(), async (req, res) => {
  try {
    const { uid } = await req.params;
    const { page = 1, limit = 10 } = await req.query;
    const filter = await req.body;

    const data = {
      unique_id: uid,
      page,
      limit,
      filter,
    };

    const inventories = new ServicesInventories(data);
    var result;

    if (uid) {
      const find = await inventories.get();

      if (!find) {
        res.status(404).json({
          success: false,
          message: "data tidak ditemukan",
        });
        return;
      }

      result = find;
    } else {
      const find = await inventories.getAll();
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
InventoriesControllers.post(`/inventories-delete`, VerifyToken(), async (req, res) => {
  try {
    const data = await req.body;
    const query = await req.query;
    const hard = (await query.hard) ? query.hard : false;
    const { result_token } = await req;

    const upsert = await ps.$transaction(async (tx) => {
      for (const e of data) {
        if (hard) {
          const hapusData = { unique_id: e };

          const hapus = await HelperDelete(tx, "inventories", hapusData, ["inventory_movement_item", "files"]);
        } else {
          const inventory = new ServicesInventories({
            unique_id: e,
            is_deleted: true,
            created_by: result_token?.unique_id,
          });
          const updatedInven = await inventory.upsert(tx);
        }
      }
    });

    // for (const e of data) {
    //   const inventories = new ServicesInventories({ unique_id: e });

    //   const hapus = await inventories.delete(hard);
    // }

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

export default InventoriesControllers;
