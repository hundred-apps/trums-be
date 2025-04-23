import express from "express";
import CekUserAgent from "../../libs/CekUserAgent";
import { ServicesInventories } from "../../services/inventory_management/Inventories";
import { VerifyToken } from "../../libs/jwt";
import ps from "../../models/PrismaModel";

const InventoriesControllers = express.Router();

// create
InventoriesControllers.post(`/inventories-create`, VerifyToken(), async (req, res) => {
  try {
    var data = await req.body;
    const { result_token } = await req;

    data.created_by = result_token?.unique_id || "52c4608c2f126708211b9e0a60eaf050";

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
    const { contact } = await req.query;
    const { page = 1, limit = 10 } = await req.query;
    const filter = await req.body;

    const data = {
      page,
      limit,
      filter,
    };

    if (uid) data.unique_id = uid;
    if (contact) data.contact_id = contact;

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
    } else if (contact) {
      const find = await inventories.GetWithContactId();

      if (find.length === 0) {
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

    for (const e of data) {
      const inventories = new ServicesInventories({ unique_id: e });

      const hapus = await inventories.delete();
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

export default InventoriesControllers;
