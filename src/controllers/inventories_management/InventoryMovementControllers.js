import express from "express";
import { ServicesInventoryMovement } from "../../services/inventory_management/Inventories_movement";
import { VerifyToken } from "../../libs/jwt";
import UploadFile from "../../libs/HandleUpload";
import InventoriyMovementModel from "../../models/inventory_management/InventoriesMovementModel";
import { BaseResponse } from "../../libs/BaseRespon";
import { HelperDelete } from "../../helper/HelperDelete";
import ps from "../../models/PrismaModel";
import { ServicesInventories } from "../../services/inventory_management/Inventories";
import { DeleteFiles } from "../../libs/DeleteFiles";
import InquiriesModel from "../../models/inventory_management/InquiriesModel";
import PurchaseOrder from "../../models/PurchaseOrderModel";
import { RelationInventoryMovement } from "../../helper/HelperInventoryMovement";
import TableConfig from "../../config/TableConfig";
import { HelperSetupFiles } from "../../helper/HelperFiles";
import { sendWhatsappNotification } from "../../libs/SendNotificationWhatsapp";

const InventoryMovementControllers = express.Router();

// create
InventoryMovementControllers.post(
  `/inventory-movement-create`,
  UploadFile.any("files"),
  VerifyToken(),
  async (req, res) => {
    const files = req.files || [];

    let savedFiles = files;
    try {
      var data = await req.body;
      const { result_token } = await req;

      data = { ...data, created_by: result_token?.unique_id || "52c4608c2f126708211b9e0a60eaf050" };

      const { rootFiles, itemFilesMap } = await HelperSetupFiles(files, req.body, ["movement_item"]);
      data.files = rootFiles;

      data.movement_item = (data.movement_item || []).map((item, i) => ({
        ...item,
        files: itemFilesMap["movement_item"]?.[i] || [],
      }));

      const inventory_movement = new ServicesInventoryMovement(data);
      const upsert = await inventory_movement.upsert();

      if (upsert.success && upsert.notification) {
        upsert.message.requester = data.created_by;

        if (upsert.notification === "request_bill") {
          void sendWhatsappNotification("request_bill", upsert.message);
        } else {
          void sendWhatsappNotification("request_invoice", upsert.message);
        }
      }

      await BaseResponse(res, 201, req.result_token, upsert.message, "berhasil");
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

    await BaseResponse(res, 200, req.result_token, result, "berhasil");
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
});

InventoryMovementControllers.post(`/inventory-movement-by-so`, VerifyToken(), async (req, res) => {
  try {
    const { uid_po, keyword = "", offset = 1, limit = 10, type = "so" } = req.body;

    // Validasi input
    if (!uid_po) {
      return await BaseResponse(res, 400, req.result_token, false, "UID harus di isi", false);
    }

    // Konversi page dan limit ke number
    const pageNumber = Math.max(1, parseInt(offset) || 1);
    const limitNumber = Math.max(1, parseInt(limit) || 10);
    const skip = (pageNumber - 1) * limitNumber;

    const FindPo = await PurchaseOrder.findUnique({
      where: { unique_id: uid_po },
    });

    if (!FindPo) {
      return await BaseResponse(res, 404, req.result_token, false, "Data tidak ditemukan", false);
    }

    const FindInquirySo = await InquiriesModel.findMany({
      where: {
        reference: type,
        reference_id: FindPo.unique_id,
      },
    });

    if (FindInquirySo.length === 0) {
      return await BaseResponse(res, 404, req.result_token, false, "Data tidak ditemukan", false);
    }

    const inquiryIds = FindInquirySo.map((inq) => inq.unique_id);

    const config = TableConfig["inventory_movement"];

    // Build where clause dengan keyword search
    const whereClause = {
      reference: "inquiry",
      reference_id: { in: inquiryIds },
    };

    // Jika ada keyword, tambahkan filter search
    if (keyword && keyword.trim() !== "") {
      whereClause.OR = [
        // { from_name: { contains: keyword } },
        { to_name: { contains: keyword } },
        {
          inventory_movement_item: {
            some: {
              inventory: {
                catalogue: {
                  name: {
                    contains: keyword,
                  },
                },
              },
            },
          },
        },
        {
          inventory_movement_item: {
            some: {
              inventory: {
                catalogue: {
                  brand: {
                    name: {
                      contains: keyword,
                    },
                  },
                },
              },
            },
          },
        },
        {
          inventory_movement_item: {
            some: {
              inventory: {
                catalogue: {
                  sn: {
                    contains: keyword,
                  },
                },
              },
            },
          },
        },
      ];
    }

    // Get total count untuk pagination
    const totalData = await InventoriyMovementModel.count({
      where: whereClause,
    });

    // Get data dengan pagination dan search
    const FindInvenMovement = await InventoriyMovementModel.findMany({
      where: whereClause,
      include: config.includes,
      skip: skip,
      take: limitNumber,
      orderBy: { created_at: "desc" }, // Sesuaikan dengan field yang ada
    });

    if (!FindInvenMovement || FindInvenMovement.length === 0) {
      return await BaseResponse(res, 404, req.result_token, false, "Inventory movement tidak ditemukan", false);
    }

    // Format response dengan pagination info
    const paginationData = {
      pagination: {
        page: pageNumber,
        limit: limitNumber,
        total_data: totalData,
        total_pages: Math.ceil(totalData / limitNumber),
      },
    };

    await BaseResponse(res, 200, req.result_token, FindInvenMovement, "berhasil", true, paginationData);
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
      where: { ...where, reference_to: "contact" },
      include: {
        inventory_movement_item: {
          include: {
            inventory: {
              include: {
                catalogue: {
                  include: {
                    brand: {
                      select: {
                        name: true,
                      },
                    },
                  },
                },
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
      }, {}),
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
InventoryMovementControllers.post(`/inventory-movement-delete`, VerifyToken(), async (req, res) => {
  try {
    var data = await req.body;
    const { result_token } = await req;

    const upsert = await ps.$transaction(async (tx) => {
      for (const e of data) {
        const hapusData = { unique_id: e, created_by: result_token?.unique_id };

        // const findItem = await tx.inventory_movement_item.findMany({
        //   where: {
        //     movement_id: e,
        //   },
        // });

        const hapus = await HelperDelete(tx, "inventory_movement", hapusData, ["inventory_movement_item"]);

        if (["done", "delivery"].includes(hapus.message.status) && hapus.message.inventory_movement_item.length > 0) {
          for (const e of hapus.message.inventory_movement_item) {
            if (e.inventory_id) {
              var quantity = 0;

              const findInventory = await tx.inventories.findUnique({
                where: { unique_id: e.inventory_id },
              });

              if (findInventory) {
                if (hapus.message.type === "in") {
                  quantity = findInventory.quantity - e.quantity;
                } else if (hapus.message.type === "out") {
                  quantity = findInventory.quantity + e.quantity;
                }

                const DataInven = { unique_id: e.inventory_id, quantity, created_by: result_token?.unique_id };

                const updateInventory = await new ServicesInventories(DataInven).upsert(tx);
              }
            }
          }
        }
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

export default InventoryMovementControllers;
