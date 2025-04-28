import express from "express";
import { ServicesInventoryMovement } from "../../services/inventory_management/Inventories_movement";
import { VerifyToken } from "../../libs/jwt";
import UploadFile from "../../libs/HandleUpload";
import InventoriyMovementModel from "../../models/inventory_management/InventoriesMovementModel";
import { ServiceTransactionRecaps } from "../../services/TransactionRecaps";

const InventoryMovementControllers = express.Router();

// create
InventoryMovementControllers.post(
  `/inventory-movement-create`,
  VerifyToken(),
  UploadFile.any("files"),
  async (req, res) => {
    try {
      var data = await req.body;
      const files = await req.files;
      const { result_token } = await req;

      data = { ...data, created_by: result_token?.unique_id || "52c4608c2f126708211b9e0a60eaf050" };
      if (files) data = { ...data, files: files };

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
  }
);

// read
InventoryMovementControllers.get(`/inventory-movement-read/:uid?`, VerifyToken(), async (req, res) => {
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

// read
InventoryMovementControllers.post(`/inventory-movement`, VerifyToken(), async (req, res) => {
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
      where: where,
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

    const result = Object.values(
      find.reduce((grouped, element) => {
        if (element.reference_to !== "contact") return grouped;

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

    // upsert ke recaps
    // for (const dataResult of result) {
    //   const data = {
    //     contact_id: dataResult.contact_id,
    //     contact_name: dataResult.contact_name,
    //     contact_version: dataResult.contact_version,
    //     recaps_item: dataResult.inventory_movement_items,
    //     // [
    //     //   {
    //     //     quantity: dataResult.inventory_movement_items.quantity,
    //     //     selling_price: dataResult.inventory_movement_items.selling_price,
    //     //     inventory_id: dataResult.inventory_movement_items.inventory_id,
    //     //     inventory_name: dataResult.inventory_movement_items.inventory_name,
    //     //     location_id: dataResult.inventory_movement_items.location_id,
    //     //     location_name: dataResult.inventory_movement_items.location_name,
    //     //     transaction_date: dataResult.inventory_movement_items.transaction_date,
    //     //     inventory_movement_id: dataResult.inventory_movement_items.inventory_movement_id,
    //     //   },
    //     // ],
    //   };

    //   console.log(data);

    //   // const TransRecaps = await new ServiceTransactionRecaps(data);
    //   // await TransRecaps.upsert();
    // }

    if (result.length === 0) {
      return res.status(404).json({
        success: false,
        message: "data tidak ditemukan",
      });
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
InventoryMovementControllers.post(`/inventory-movement-delete`, VerifyToken(), async (req, res) => {
  try {
    const data = await req.body;

    for (const e of data) {
      const inventoryMovement = new ServicesInventoryMovement({ unique_id: e });

      const hapus = await inventoryMovement.delete();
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
