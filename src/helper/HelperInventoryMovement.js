import InquiriesModel from "../models/inventory_management/InquiriesModel";
import PurchaseOrder from "../models/PurchaseOrderModel";
import ReceivesModel from "../models/scm/ReceivesModel";
import { CatalogueExample } from "../services/Catalogues";
import { ServiceContact } from "../services/Contact";
import { HelperDeliveries } from "./HelperDeliveries";
import { HelperGetFiles } from "./HelperFiles";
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
};
