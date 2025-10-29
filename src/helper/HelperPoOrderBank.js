import PurchaseOrderBankModel from "../models/scm/PurchaseOrderBankModel";

export const RelationPoOrderbank = async (reference, existingData) => {
  existingData.purchase_order_bank = null;

  const findPoOrderBank = await PurchaseOrderBankModel.findMany({
    where: {
      reference,
      reference_id: existingData.unique_id,
    },
  });

  if (findPoOrderBank.length > 0) {
    existingData.purchase_order_bank = findPoOrderBank;
  }
};
