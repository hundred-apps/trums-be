import PaymentTermsModel from "../models/PaymentTerms";
import { ServicePriceTag } from "../services/Pricetag";
import { ServicesCanvassing } from "../services/scm/Canvassing";
import { HandlePurchaseOrder } from "../services/scm/PurchaseOrder";

export const HelperRefPaymentTerms = async (existingData) => {
  existingData.reference_data = null;

  if (existingData && existingData.reference && existingData.reference_id) {
    if (existingData.reference === "rab") {
      const findCanvs = await new ServicesCanvassing({ unique_id: existingData.reference_id }).get();
      if (findCanvs) existingData.reference_data = findCanvs;
    } else if (existingData.reference === "po") {
      const findPo = await new HandlePurchaseOrder({ unique_id: existingData.reference_id }).get();
      if (findPo) existingData.reference_data = findPo;
    } else if (existingData.reference === "offer") {
      const findPricetag = await new ServicePriceTag({ unique_id: existingData.reference_id }).get();
      if (findPricetag) existingData.reference_data = findPricetag;
    }
  }

  return existingData;
};

export const GetPaymentTerms = async (existingData, reference) => {
  existingData.payment_terms = null;

  const findPaymentTerms = await PaymentTermsModel.findMany({
    where: {
      reference: reference,
      reference_id: existingData.unique_id,
    },
    orderBy: {
      order: "asc",
    },
  });

  if (findPaymentTerms && findPaymentTerms.length > 0) existingData.payment_terms = findPaymentTerms;
};
