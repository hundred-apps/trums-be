import express from "express";
import { ServicesInventoryMovement } from "../../services/inventory_management/Inventories_movement";
import { VerifyToken } from "../../libs/jwt";
import UploadFile from "../../libs/HandleUpload";
import InventoriyMovementModel from "../../models/inventory_management/InventoriesMovementModel";
import { BaseResponse } from "../../libs/BaseRespon";

const InventoryMovementControllers = express.Router();

// create
InventoryMovementControllers.post(
  `/inventory-movement-create`,
  UploadFile.any("files"),
  VerifyToken("create_inventory_movement"),
  async (req, res) => {
    try {
      var data = await req.body;
      const files = await req.files;
      const { result_token } = await req;

      data = { ...data, created_by: result_token?.unique_id || "52c4608c2f126708211b9e0a60eaf050" };
      if (files) data = { ...data, files: files };

      const inventory_movement = new ServicesInventoryMovement(data);
      const upsert = await inventory_movement.upsert();

      await BaseResponse(res, 201, req.result_token, result, "berhasil delete");
    } catch (error) {
      res.status(500).json({
        success: false,
        message: error.message,
      });
    }
  }
);

// read
InventoryMovementControllers.get(
  `/inventory-movement-read/:uid?`,
  VerifyToken("view_inventory_movement"),
  async (req, res) => {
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

      await BaseResponse(res, 200, req.result_token, result, "berhasil");
    } catch (error) {
      res.status(500).json({
        success: false,
        message: error.message,
      });
    }
  }
);

// read
InventoryMovementControllers.post(`/inventory-movement`, VerifyToken("view_inventory_movement"), async (req, res) => {
  try {
    const { contact_id, start_date, end_date } = await req.body;
    var where = { created_at: {} };

    if (start_date) where.created_at.gte = start_date;
    if (end_date) where.created_at.lte = end_date;
    // if (contact_id) {
    //   where.inventory_movement_item = {
    //     some: {
    //       contact_id: {
    //         in: contact_id,
    //       },
    //     },
    //   };
    // }

    const find = await InventoriyMovementModel.findMany({
      where: { ...where, reference_to: "contact" },
      include: {
        inventory_movement_item: {
          include: {
            inventory: {
              include: {
                catalogue: true,
                location: true,
              },
            },
          },
        },
        files: true,
      },
    });

    if (find.length === 0) {
      return await BaseResponse(res, 404, req.result_token, false, "Data tidak ditemukan", false);
    }

    const result = Object.values(
      find.reduce((grouped, element) => {
        const { to: contactId, to_name, to_version, files, inventory_movement_item } = element;

        inventory_movement_item.forEach((item) => {
          if (!grouped[contactId]) {
            grouped[contactId] = {
              contact_id: contactId,
              contact_name: to_name,
              contact_version: to_version,
              inventory_movement_items: [],
              files: [...files],
            };
          } else {
            grouped[contactId].files.push(...files);
          }

          grouped[contactId].inventory_movement_items.push({
            unique_id: item?.unique_id,
            inventory_movement_id: item?.movement_id,
            quantity: item?.quantity,
            selling_price: item?.selling_price,
            sn: item.inventory?.sn || null,
            unit_name: item.inventory?.unit_name || null,
            inventory_id: item?.inventory_id,
            inventory_name: item.inventory?.catalogue?.name,
            location_id: item.inventory?.location_id,
            location_name: item.inventory?.location?.name,
            transaction_date: item.created_at,
          });
        });

        return grouped;
      }, {})
    );

    await BaseResponse(res, 200, req.result_token, result);
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
});

// delete
InventoryMovementControllers.post(
  `/inventory-movement-delete`,
  VerifyToken("delete_inventory_movement"),
  async (req, res) => {
    try {
      const data = await req.body;

      for (const e of data) {
        const inventoryMovement = new ServicesInventoryMovement({ unique_id: e });

        const hapus = await inventoryMovement.delete();
      }

      await BaseResponse(res, 201, req.result_token, result, "berhasil delete");
    } catch (error) {
      res.status(500).json({
        success: false,
        message: error.message,
      });
    }
  }
);

export default InventoryMovementControllers;
