import InquiriesModel from "../models/inventory_management/InquiriesModel";
import PurchaseOrder from "../models/PurchaseOrderModel";
import ReceivesModel from "../models/scm/ReceivesModel";
import { CatalogueExample } from "../services/Catalogues";
import { ServiceContact } from "../services/Contact";
import { HelperDeliveries } from "./HelperDeliveries";
import { HelperGetFiles } from "./HelperFiles";
import { InquiriesGetRelation } from "./HelperInquiries";
import { ReferenceMoveItem } from "./HelperInventoryMoveItem";
import { HelperRelationGetTrails } from "./HelperItemRequestTrail";

const getData = async (type, id) => {
  if (!id) return null;
  const Model = type === "catalogue" ? CatalogueExample : type === "contact" ? ServiceContact : null;
  if (!Model) return null;
  const instance = new Model({ unique_id: id });

  const find = await instance.get();

  return find ? find : null;
};

export const RelationInventoryMovement = async (existingData) => {
  existingData.data_reference = existingData.data_reference_to = existingData.data_reference_from = null;

  existingData.data_reference_to = await getData(existingData?.reference_to, existingData?.to);
  existingData.data_reference_from = await getData(existingData?.reference_from, existingData?.from);

  if (existingData.inventory_movement_item && existingData.inventory_movement_item.length > 0) {
    for (const e of existingData.inventory_movement_item) {
      await ReferenceMoveItem(e);
    }
  }

  if (existingData.delivery) await HelperDeliveries(existingData.delivery);

  await HelperRelationGetTrails(existingData);

  const refMap = {
    inquiry: InquiriesModel,
    receives: ReceivesModel,
    po: PurchaseOrder,
    so: PurchaseOrder,
  };

  const Model = refMap[existingData.reference];

  if (Model) {
    const where =
      existingData.reference === "po"
        ? { unique_id: existingData.reference_id, type: "po" }
        : existingData.reference === "so"
          ? { unique_id: existingData.reference_id, type: "so" }
          : { unique_id: existingData.reference_id };

    if (where.unique_id === null) where.unique_id = existingData.unique_id;

    const find = await Model.findUnique({ where });

    existingData.data_reference = find;
  }

  const findFiles = await HelperGetFiles("inventory_movement", existingData.unique_id);
  existingData.files = findFiles;

  // handle status invoices
  await GetStatusInvoiceInvMove(existingData);
};

export const calculateQuantityAdjustment = ({ existingData, data, e, findMoveItem }) => {
  let quantityAdjustment = 0;

  const doneStatusList = ["done", "delivery"];
  const pendingStatusList = ["draft", "waiting", "ready"];

  const currentStatus = existingData?.status?.toLowerCase().trim();
  const newStatus = data?.status?.toLowerCase().trim();

  // fallback ke existingData kalau data.type kosong
  const type = (data?.type ?? existingData?.type)?.toLowerCase().trim();

  const isFromPending = pendingStatusList.includes(currentStatus);
  const isToPending = pendingStatusList.includes(newStatus);

  const isFromDone = doneStatusList.includes(currentStatus);
  const isToDone = doneStatusList.includes(newStatus);

  // console.log("STATUS:", currentStatus, "→", newStatus);
  // console.log("TYPE:", type);
  // console.log(e.quantity);
  // console.log(isToDone, isFromDone);

  // =====================
  // CREATE
  // =====================
  if (!existingData) {
    if (isToDone) {
      if (type === "in") {
        quantityAdjustment = Number(e.quantity);
      } else if (type === "out") {
        quantityAdjustment = Number(e.quantity);
      }
    } else {
      quantityAdjustment = 0;
    }
  }

  // =====================
  // UPDATE
  // =====================
  else {
    // DONE → PENDING (rollback)
    if (isFromDone && isToPending) {
      quantityAdjustment = -Number(findMoveItem?.quantity || 0);
    }

    // PENDING → DONE (apply)
    else if (isFromPending && isToDone) {
      if (type === "in") {
        quantityAdjustment = Number(e.quantity);
      } else if (type === "out") {
        quantityAdjustment = Number(e.quantity);
      }
    }

    // DONE → DONE (adjust selisih)
    else if (isFromDone && isToDone) {
      const oldQty = Number(findMoveItem?.quantity || 0);
      const newQty = Number(e.quantity);

      if (oldQty !== newQty) {
        if (type === "in") {
          // quantityAdjustment = oldQty - newQty;
          quantityAdjustment = newQty - oldQty;
        } else if (type === "out") {
          quantityAdjustment = newQty - oldQty;
        }
      } else {
        quantityAdjustment = 0;
      }
    }

    // PENDING → PENDING
    else {
      quantityAdjustment = 0;
    }
  }

  // console.log("FINAL:", quantityAdjustment);

  return quantityAdjustment;
};

export const GetReferenceDataInventoryMove = async (existingData) => {
  existingData.reference_data = null;
  if (existingData.reference === "inquiry") {
    if (existingData.reference_id) {
      const findInq = await InquiriesModel.findUnique({
        where: {
          unique_id: existingData.reference_id,
        },
      });

      if (findInq) {
        await InquiriesGetRelation(findInq, existingData.reference);
        existingData.reference_data = await findInq;
      }
    }
  }
};

export const GetStatusInvoiceInvMove = async (existingData) => {
  await GetReferenceDataInventoryMove(existingData);

  const total = existingData.inventory_movement_item.length;

  const invoiced = existingData.inventory_movement_item.filter((item) => item.invoice_items?.length > 0).length;

  // existingData.total_item =  `${invoiced}/${total}`;
  existingData.total_item = total;
  existingData.total_invoice = invoiced;
};
