import express from "express";
import { ServicesInventoryMovementItem } from "../../services/inventory_management/InventoryMovementItem";
import ps from "../../models/PrismaModel";
import { VerifyToken } from "../../libs/jwt";
import { BaseResponse } from "../../libs/BaseRespon";
import { HelperDelete } from "../../helper/HelperDelete";
import UploadFile from "../../libs/HandleUpload";
import { DeleteFiles } from "../../libs/DeleteFiles";

const InventoryMovementItemControllers = express.Router();

// create
InventoryMovementItemControllers.post(
  `/inventory-movement-item-create`,
  UploadFile.any("files"),
  VerifyToken(),
  async (req, res) => {
    const files = req.files || [];

    let savedFiles = files;

    try {
      var data = await req.body;
      const { result_token } = await req;
      data = { ...data, created_by: result_token?.unique_id || "52c4608c2f126708211b9e0a60eaf050" };

      // Map penampung
      const rootFiles = []; // files[i]

      for (const f of files) {
        let m;

        if (f.fieldname === "files") {
          rootFiles.push(f);
          continue;
        }

        m = f.fieldname.match(/^files\[(\d+)\]$/);
        if (m) {
          rootFiles.push(f);
          continue;
        }

        // ✅ inspection_item[i][files]
        // m = f.fieldname.match(/^inspection_item\[(\d+)\]\[files\]$/);
        // if (m) {
        //   (itemFiles[m[1]] ??= []).push(f);

        //   continue;
        // }
      }

      data.files = rootFiles;

      const inventory_movement = new ServicesInventoryMovementItem(data);

      const upsert = await ps.$transaction(async (tx) => {
        return await inventory_movement.upsert(tx);
      });

      await BaseResponse(res, 201, req.result_token, upsert.message);
    } catch (error) {
      if (savedFiles && savedFiles?.length >= 1) {
        for (const filePath of savedFiles) {
          await DeleteFiles(filePath.filename);
        }
      }

      res.status(500).json({
        success: false,
        message: error.message,
      });
    }
  },
);

// read
InventoryMovementItemControllers.get(`/inventory-movement-item-read/:uid?`, VerifyToken(), async (req, res) => {
  try {
    const { uid } = await req.params;
    const inventories = new ServicesInventoryMovementItem({ unique_id: uid });
    var result;

    if (uid) {
      const find = await inventories.get();

      if (!find) {
        await BaseResponse(res, 404, req.result_token, result, false);

        return;
      }

      result = find;
    } else {
      const find = await inventories.getAll();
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
InventoryMovementItemControllers.post(`/inventory-movement-item-delete`, VerifyToken(), async (req, res) => {
  try {
    var data = await req.body;
    const { result_token } = await req;

    const upsert = await ps.$transaction(async (tx) => {
      for (const e of data) {
        const hapusData = { unique_id: e, created_by: result_token?.unique_id };
        const hapus = await HelperDelete(tx, "inventory_movement_item", hapusData);
      }
    });

    await BaseResponse(res, 201, req.result_token, false, "berhasil delete");
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
});

export default InventoryMovementItemControllers;
