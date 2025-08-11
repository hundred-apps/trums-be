import TransactionRecapsItemsModels from "../models/TransactionRecapsItemModel";
import TransactionRecaps from "../models/TransactionRecapsModel";
import { CatalogueExample } from "../services/Catalogues";
import { ServiceTransactionRecaps } from "../services/TransactionRecaps";

export const HelperInvoiceRefence = async (existingData) => {
  let relatedData = null;

  if (existingData?.reference && existingData?.reference_id) {
    switch (existingData.reference) {
      case "transaction_recap":
        relatedData = await TransactionRecaps.findUnique({ where: { unique_id: existingData.reference_id } });
        if (relatedData) existingData.transaction_recap = relatedData;

        for (const e of existingData.invoice_item) {
          const item = await HelperInvoiceItemRefence(e, existingData.reference);
        }
        break;

      case "sales":
        // TODO: Implementasi nanti
        break;

      default:
        relatedData = await new CatalogueExample({ unique_id: existingData.reference_id }).get();
        if (relatedData) existingData.catalogue = relatedData;
        break;
    }
  }

  return existingData;
};

export const HelperInvoiceItemRefence = async (existingData, reference) => {
  let relatedData = null;

  if (existingData.item_id) {
    switch (reference) {
      case "transaction_recap":
        relatedData = await TransactionRecapsItemsModels.findUnique({ where: { unique_id: existingData.item_id } });
        if (relatedData) existingData.transaction_recap_item = relatedData;

        break;

      case "sales":
        // TODO: Implementasi nanti
        break;

      default:
        // TODO: Implementasi catalogue
        break;
    }
  }

  return existingData;
};
