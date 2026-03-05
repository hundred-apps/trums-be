import { HelperTrailQuantity } from "../helper/HelperItemRequestTrail";
import InventoriesModel from "../models/inventory_management/InventoriesModel";

export const StatisticInventories = async (where) => {
  const gudang = await InventoriesModel.findMany({ where });

  let summary = {
    total_item: 0,
    total_available: 0,
    total_booking: 0,
    total_request: 0,
    total_order: 0,
    total_empty: 0,
    total_inventories: 0,
  };

  // untuk hitung location unik
  const uniqueLocations = new Set();

  for (const item of gudang) {
    await HelperTrailQuantity(item.unique_id, item);

    summary.total_item += 1;

    if (item.available > 0) summary.total_available += 1;
    if (item.booking > 0) summary.total_booking += 1;
    if (item.request > 0) summary.total_request += 1;
    if (item.order > 0) summary.total_order += 1;
    if (item.quantity === 0) summary.total_empty += 1;

    if (item.location_id) {
      uniqueLocations.add(item.location_id);
    }
  }

  summary.total_inventories = uniqueLocations.size;

  return summary;
};
