import { CatalogueExample } from "../services/Catalogues";
import { ServiceTransactionRecaps } from "../services/TransactionRecaps";

export const HelperInvoiceRefence = async (existingData) => {
  let relatedData = null;

  if (existingData?.reference && existingData?.reference_id) {
    switch (existingData.reference) {
      case "transaction_recap":
        relatedData = await new ServiceTransactionRecaps({ unique_id: existingData.reference_id }).get();
        if (relatedData) existingData.reference_transaction_recap = relatedData;
        break;

      case "sales":
        // TODO: Implementasi nanti
        break;

      default:
        relatedData = await new CatalogueExample({ unique_id: existingData.reference_id }).get();
        if (relatedData) existingData.reference_catalogue = relatedData;
        break;
    }
  }

  return existingData;
};
