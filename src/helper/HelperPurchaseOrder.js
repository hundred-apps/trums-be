import InvoicesModel from "../models/finance_management/InvoicesModel";
import { HelperGetFiles } from "./HelperFiles";
import { HelperGetTrails } from "./HelperItemRequestTrail";
import { GetPaymentTerms } from "./HelperPaymentTerms";
import { RelationPoOrderbank } from "./HelperPoOrderBank";
import { HelperRefrencePricetag } from "./HelperPricetag";
import { getReferencePricetagItem } from "./HelperPricetagItem";
import { HelperGetTransactionRef } from "./HelperRefrenceTransaction";

export const PurchaseOrderRelation = async (existingData) => {
  existingData.reference_data = [];
  const findFiles = await HelperGetFiles("purchase_order", existingData.unique_id);
  existingData.files = findFiles;

  await HelperGetTrails("po", existingData);
  await HelperGetTransactionRef("po", existingData);
  await RelationPoOrderbank("purchase_order", existingData);
  await GetPaymentTerms(existingData, "po");

  if (existingData.purchase_order_item) {
    for (const item of existingData.purchase_order_item) {
      if (item?.pricetag_item?.pricetag) {
        await HelperRefrencePricetag(item?.pricetag_item?.pricetag);
      }

      if (item.pricetag_item?.reference_id) {
        await getReferencePricetagItem(item.pricetag_item);
      }
    }
  }

  const findInvoices = await InvoicesModel.findMany({
    where: { reference: { in: ["purchase_order", "sales"] }, reference_id: existingData.unique_id },
  });
  if (findInvoices.length >= 1) existingData.reference_data = findInvoices;
};
