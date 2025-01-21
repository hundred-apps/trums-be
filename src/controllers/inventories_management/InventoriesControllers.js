import express from "express";
import CekUserAgent from "../../libs/CekUserAgent";
import { GenerateMd5 } from "../../libs/HandleGenerate";
import { ServicesInventories } from "../../services/inventory_management/Inventories";

const InventoriesControllers = express.Router();

// create
InventoriesControllers.post(`/inventories-create`, async (req, res) => {
  try {
    var data = await req.body;
    const { result_token } = await req;
    data = { ...data, created_by: "6e4de569e4c7e869ea3a9c9de128148a" };

    // Jika request datang dari browser, generate unique_id
    if (!data.unique_id) {
      const generateId = await GenerateMd5(`${data.unique_code}`);
      data = { ...data, unique_id: generateId };
    }

    const position_permission = new ServicesInventories(data);

    const upsert = await position_permission.upsert();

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
InventoriesControllers.get(`/inventories-read/:uid?`, async (req, res) => {
  try {
    const { uid } = await req.params;
    const inventories = new ServicesInventories({ unique_id: uid });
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

// update
InventoriesControllers.put(`/inventories-update/:uid`, async (req, res) => {
  try {
    const { uid } = await req.params;
    const data = await req.body;

    const update = await model.update({
      where: {
        unique_id: uid,
      },
      data: data,
    });

    res.status(200).json({
      success: true,
      message: "berhasil update",
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
});

// delete
InventoriesControllers.delete(`/inventories-delete/:uid`, async (req, res) => {
  try {
    const { uid } = await req.params;
    const inventories = new ServicesInventories({ unique_id: uid });

    const hapus = await inventories.detele();

    if (!hapus.success) {
      res.status(404).json({
        success: false,
        message: "data tidak ditemukan",
      });
      return;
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
