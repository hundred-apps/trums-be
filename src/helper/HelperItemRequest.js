import InventoriesModel from "../models/inventory_management/InventoriesModel";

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
