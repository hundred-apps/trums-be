import ContactModel from "../models/ContactModel";
import BillsModel from "../models/finance_management/BillsModel";
import InvoicesModel from "../models/finance_management/InvoicesModel";
import PurchaseOrder from "../models/PurchaseOrderModel";

export const RelationTransactionItem = async (existingData) => {
  existingData.reference_data = null;
  existingData.party_data = null;

  if (existingData.reference) {
    if (existingData.reference === "bill") {
      const FindBills = await BillsModel.findUnique({
        where: {
          unique_id: existingData.reference_id,
        },
      });
      existingData.reference_data = await FindBills;
    } else if (existingData.reference === "invoice") {
      const FindInvoice = await InvoicesModel.findUnique({
        where: {
          unique_id: existingData.reference_id,
        },
      });

      existingData.reference_data = await FindInvoice;
    } else if (existingData.reference === "po" || existingData.reference === "so") {
      const FindPoSo = await PurchaseOrder.findUnique({
        where: {
          unique_id: existingData.reference_id,
        },
      });

      existingData.reference_data = await FindPoSo;
    }
  }

  if (existingData.party) {
    if (existingData.party === "contacts") {
      const findParty = await ContactModel.findUnique({
        where: {
          unique_id: existingData.party_id,
        },
      });
      existingData.party_data = findParty;
    }
  }
};
