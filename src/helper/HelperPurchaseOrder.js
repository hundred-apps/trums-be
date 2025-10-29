import { HelperGetFiles } from "./HelperFiles";
import { HelperGetTrails } from "./HelperItemRequestTrail";
import { RelationPoOrderbank } from "./HelperPoOrderBank";
import { HelperGetTransactionRef } from "./HelperRefrenceTransaction";

export const PurchaseOrderRelation = async (existingData) => {
  const findFiles = await HelperGetFiles("purchase_order", existingData.unique_id);
  existingData.files = findFiles;
  await HelperGetTrails("po", existingData);
  await HelperGetTransactionRef("po", existingData);
  await RelationPoOrderbank("purchase_order", existingData);
};
