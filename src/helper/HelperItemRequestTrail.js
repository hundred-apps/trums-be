import InventoriesModel from "../models/inventory_management/InventoriesModel";
import InventoriyMovementItemModel from "../models/inventory_management/InventoryMovementItemModel";
import ItemRequestTrailModel from "../models/ItemRequestTrailModel";
import PurchaseOrder from "../models/PurchaseOrderModel";
import CanvassingVendorModel from "../models/scm/CanvassingVendorModel";
import PurchaseRequestModel from "../models/scm/PurchaseRequestModel";
import { ServicesItemRequestTrail } from "../services/ItemRequestTrail";

export const HelperItemRequestTrail = async (tx, trails, reference, parentData) => {
  var result = [];

  if (trails && trails.length > 0) {
    for (const e of trails) {
      e.reference = e.reference ?? reference;
      e.reference_id = parentData.unique_id;
      e.reference_version = parentData.version;
      e.created_by = parentData.created_by;

      const upsert = await new ServicesItemRequestTrail(e).upsert(tx);
      result.push(upsert);
    }
  }

  return result;
};

export const HelperTrailQuantity = async (reference_id, existingData) => {
  const trails = await ItemRequestTrailModel.findMany({
    where: {
      reference_id,
      reference: { in: ["po", "pr", "inventory"] },
      status: "done",
    },
    orderBy: {
      version: "desc",
    },
  });

  let order = 0;
  let request = 0;
  let booking = 0;

  for (const trail of trails) {
    if (trail.reference === "po" && order === 0) {
      order = trail.quantity;
    }

    if (trail.reference === "pr" && request === 0) {
      request = trail.quantity;
    }

    if (trail.reference === "inventory" && booking === 0) {
      booking = trail.quantity;
    }

    if (order && request && booking) break;
  }

  existingData.order = order;
  existingData.request = request;
  existingData.booking = booking;
  existingData.available = (existingData.quantity || 0) - booking;

  return existingData;
};

export const HelperGetTrails = async (reference, existingData) => {
  const trails = await ItemRequestTrailModel.findMany({
    where: { reference, reference_id: existingData.unique_id },
    orderBy: { version: "desc" },
    include: {
      item_request: {
        include: {
          catalogue: true,
          inventory: true,
          inquiry: true,
        },
      },
    },
  });

  existingData.items_request_trail = trails ?? null;

  return trails;
};

export const HelperRelationGetTrails = async (existingData) => {
  existingData.data_reference = null;

  if (existingData.reference_id) {
    switch (existingData.reference) {
      case "po":
        const findPO = await PurchaseOrder.findUnique({ where: { unique_id: existingData.reference_id } });
        existingData.data_reference = findPO ?? null;
        break;
      case "pr":
        const findPr = await PurchaseRequestModel.findUnique({ where: { unique_id: existingData.reference_id } });
        existingData.data_reference = findPr ?? null;
        break;
      case "inventory":
        const findInventory = await InventoriesModel.findUnique({
          where: { unique_id: existingData.reference_id },
        });
        existingData.data_reference = findInventory ?? null;
        break;
      case "checkin":
      case "checkout":
      case "movement_item":
        const FindMovementItem = await InventoriyMovementItemModel.findUnique({
          where: { unique_id: existingData.reference_id },
          include: {
            inventory_movement: true,
          },
        });
        existingData.data_reference = FindMovementItem ?? null;
        break;
      case "canvassing_vendor":
        const FIndCanvasVendor = await CanvassingVendorModel.findUnique({
          where: { unique_id: existingData.reference_id },
        });
        existingData.data_reference = FIndCanvasVendor ?? null;
        break;

      default:
        break;
    }
  }
};
