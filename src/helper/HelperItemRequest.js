import InventoriesModel from "../models/inventory_management/InventoriesModel";
import CanvassingModel from "../models/scm/CanvassingModel";
import CanvassingVendorModel from "../models/scm/CanvassingVendorModel";

export const CountStokItemRequest = async (existingData) => {
  existingData.stok = 0;

  if (existingData.catalogue_id) {
    const findInventory = await InventoriesModel.findMany({
      where: {
        catalogue_id: existingData.catalogue_id,
      },
      select: {
        quantity: true,
      },
    });
    existingData.stok = findInventory.reduce((acc, curr) => acc + curr.quantity, 0);
  }
};

export const TotalCanvassingVendor = async (existingData) => {
  existingData.total_canvassing_vendor = 0;
  existingData.data_canvassing_vendor = [];

  const canvassing = await CanvassingModel.findMany({
    where: {
      source_document: existingData.inquiry.unique_code,
    },
    include: { canvassing_item: true },
  });

  if (canvassing.length > 0) {
    for (const cavs of canvassing) {
      for (const cavItem of cavs.canvassing_item) {
        if (cavItem.catalogue_id === existingData.catalogue_id) {
          const totalVendor = await CanvassingVendorModel.count({
            where: {
              canvassing_item_id: cavItem.unique_id,
            },
          });

          existingData.total_canvassing_vendor += totalVendor;
        }
      }
    }
  }
};
