import InvoicesModel from "../models/finance_management/InvoicesModel";
import PurchaseOrder from "../models/PurchaseOrderModel";

export const findReferenceTransactionItemReference = async (existingData) => {
  existingData.reference_data = null;

  if (existingData.reference) {
    if (existingData.reference === "po") {
      const FindPo = await PurchaseOrder.findUnique({
        where: {
          unique_id: existingData.reference_id,
        },
      });
      existingData.reference_data = await FindPo;
    } else if (existingData.reference === "invoice") {
      const findAdjustmentTransaction = await InvoicesModel.findUnique({
        where: {
          unique_id: existingData.reference_id,
        },
      });

      existingData.reference_data = await findAdjustmentTransaction;
    }
  }
};
