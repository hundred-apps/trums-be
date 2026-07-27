import express from "express";
import ps from "../../models/PrismaModel";
import { VerifyToken } from "../../libs/jwt";
import { ServiceStokOpnameItem } from "../../services/inventory_management/StokOpanameItem";
import { BaseResponse } from "../../libs/BaseRespon";
import { HelperDelete } from "../../helper/HelperDelete";
import { ServiceInventoryMovementAddress } from "../../services/inventory_management/InventoryMovementAddress";

const InventoryMovementAddressControllers = express.Router();

// create
InventoryMovementAddressControllers.post(`/inventory-movement-address-create`, VerifyToken(), async (req, res) => {
  try {
    var data = await req.body;
    // const { result_token } = await req;

    // data = { ...data, created_by: result_token?.unique_id || "52c4608c2f126708211b9e0a60eaf050" };

    const InventoryMovementAddress = await new ServiceInventoryMovementAddress(data);

    const upsert = await ps.$transaction(async (tx) => {
      return await InventoryMovementAddress.upsert(tx);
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
InventoryMovementAddressControllers.get(`/inventory-movement-address-read/:uid?`, VerifyToken(), async (req, res) => {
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
    const InventoryMovementAddress = await new ServiceInventoryMovementAddress(data);

    if (uid) {
      const find = await InventoryMovementAddress.get();

      if (!find) {
        return await BaseResponse(res, 404, req.result_token, result, "data tidak ditemukan", false);

        return;
      }

      result = find;
    } else {
      const find = await InventoryMovementAddress.getAll();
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
InventoryMovementAddressControllers.post(`/inventory-movement-address-delete`, VerifyToken(), async (req, res) => {
  try {
    var data = await req.body;
    const { result_token } = await req;

    const upsert = await ps.$transaction(async (tx) => {
      for (const e of data) {
        const hapusData = { unique_id: e, created_by: result_token?.unique_id };
        const hapus = await HelperDelete(tx, "inventory_movement_address", hapusData);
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

export default InventoryMovementAddressControllers;
