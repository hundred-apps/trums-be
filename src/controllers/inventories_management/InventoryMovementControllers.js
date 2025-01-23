import express from "express";
import { GenerateDate, GenerateMd5 } from "../../libs/HandleGenerate";
import { ServicesInventoryMovement } from "../../services/inventory_management/Inventories_movement";

const InventoryMovementControllers = express.Router();

// create
InventoryMovementControllers.post(`/inventory-movement-create`, async (req, res) => {
  try {
    var data = await req.body;
    var date = await GenerateDate();
    const { result_token } = await req;
    data = { ...data, created_by: result_token?.unique_id || "6e4de569e4c7e869ea3a9c9de128148a" };

    if (!data.unique_id) {
      const Ucode = await GenerateMd5(`${data.reference}-${data.reference_id}-${date}`);
      data = { ...data, unique_code: Ucode };

      const generateId = await GenerateMd5(`${data.unique_code}`);
      data = { ...data, unique_id: generateId };
    }

    const inventory_movement = new ServicesInventoryMovement(data);

    const upsert = await inventory_movement.upsert();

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
InventoryMovementControllers.get(`/inventory-movement-read/:uid?`, async (req, res) => {
  try {
    const { uid } = await req.params;
    const inventories = new ServicesInventoryMovement({ unique_id: uid });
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
InventoryMovementControllers.put(`/inventory-movement-update/:uid`, async (req, res) => {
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
InventoryMovementControllers.delete(`/inventory-movement-delete/:uid`, async (req, res) => {
  try {
    const { uid } = await req.params;
    const inventoryMovement = new ServicesInventoryMovement({ unique_id: uid });

    const hapus = await inventoryMovement.delete();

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

export default InventoryMovementControllers;
