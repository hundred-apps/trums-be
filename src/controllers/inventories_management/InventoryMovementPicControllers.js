import express from "express";
import ps from "../../models/PrismaModel";
import { VerifyToken } from "../../libs/jwt";
import { ServiceStokOpnameItem } from "../../services/inventory_management/StokOpanameItem";
import { BaseResponse } from "../../libs/BaseRespon";
import { HelperDelete } from "../../helper/HelperDelete";
import { ServiceInventoryMovementPic } from "../../services/inventory_management/InventoryMovementPic";

const InventoryMovementPicControllers = express.Router();

// create
InventoryMovementPicControllers.post(`/inventory-movement-pic-create`, VerifyToken(), async (req, res) => {
  try {
    var data = await req.body;
    // const { result_token } = await req;

    // data = { ...data, created_by: result_token?.unique_id || "52c4608c2f126708211b9e0a60eaf050" };

    const InventoryMovementPic = await new ServiceInventoryMovementPic(data);

    const upsert = await ps.$transaction(async (tx) => {
      return await InventoryMovementPic.upsert(tx);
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
InventoryMovementPicControllers.get(`/inventory-movement-pic-read/:uid?`, VerifyToken(), async (req, res) => {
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
    const InventoryMovementPic = await new ServiceInventoryMovementPic(data);

    if (uid) {
      const find = await InventoryMovementPic.get();

      if (!find) {
        return await BaseResponse(res, 404, req.result_token, result, "data tidak ditemukan", false);

        return;
      }

      result = find;
    } else {
      const find = await InventoryMovementPic.getAll();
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
InventoryMovementPicControllers.post(`/inventory-movement-pic-delete`, VerifyToken(), async (req, res) => {
  try {
    var data = await req.body;
    const { result_token } = await req;

    const upsert = await ps.$transaction(async (tx) => {
      for (const e of data) {
        const hapusData = { unique_id: e, created_by: result_token?.unique_id };
        const hapus = await HelperDelete(tx, "inventory_movement_pic", hapusData);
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

export default InventoryMovementPicControllers;
