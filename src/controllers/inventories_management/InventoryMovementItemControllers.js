import express from "express";
import { GenerateMd5 } from "../../libs/HandleGenerate";
import { ServicesInventoryMovementItem } from "../../services/inventory_management/InventoryMovementItem";

const InventoryMovementItemControllers = express.Router();

// create
InventoryMovementItemControllers.post(`/inventory-movement-item-create`, async (req, res) => {
  try {
    var data = await req.body;
    const { result_token } = await req;
    data = { ...data, created_by: result_token?.unique_id || "6e4de569e4c7e869ea3a9c9de128148a" };

    if (!data.unique_id) {
      const generateId = await GenerateMd5(`${data.movement_id}-${data.inventory_id}`);
      data = { ...data, unique_id: generateId };
    }

    const inventory_movement = new ServicesInventoryMovementItem(data);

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
InventoryMovementItemControllers.get(`/inventory-movement-item-read/:uid?`, async (req, res) => {
  try {
    const { uid } = await req.params;
    const inventories = new ServicesInventoryMovementItem({ unique_id: uid });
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
InventoryMovementItemControllers.put(`/inventory-movement-item-update/:uid`, async (req, res) => {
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
InventoryMovementItemControllers.delete(`/inventory-movement-item-delete/:uid`, async (req, res) => {
  try {
    const { uid } = await req.params;
    const inventoryMovement = new ServicesInventoryMovementItem({ unique_id: uid });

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

export default InventoryMovementItemControllers;
