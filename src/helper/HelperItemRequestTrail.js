import ItemRequestTrailModel from "../models/ItemRequestTrailModel";
import { ServicesItemRequestTrail } from "../services/ItemRequestTrail";

export const HelperItemRequestTrail = async (tx, trails, reference, parentData) => {
  var result = [];

  if (trails && trails.length > 0) {
    for (const e of trails) {
      e.reference = reference;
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
  // mapping reference -> key di existingData
  const mapping = {
    po: "order",
    pr: "request",
    inventory: "booking",
  };

  for (const [reference, key] of Object.entries(mapping)) {
    const trail = await ItemRequestTrailModel.findFirst({
      where: {
        reference_id,
        reference,
        status: "done",
      },
      orderBy: { version: "desc" }, // ambil versi terbaru
    });

    existingData[key] = trail ? trail.quantity : 0;
  }

  // available = quantity - booking
  existingData.available = existingData.booking ? existingData.quantity - existingData.booking : existingData.quantity;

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
