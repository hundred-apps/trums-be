import TableConfig from "../config/TableConfig";
import InvoicesModel from "../models/finance_management/InvoicesModel";
import PurchaseOrder from "../models/PurchaseOrderModel";
import ReferenceTransactionAdjustmentModel from "../models/ReferenceTransactionAdjustmentModel";
import CanvassingModel from "../models/scm/CanvassingModel";
import { ServiceRefrenceTransaction } from "../services/RefrenceTransaction";

const config = TableConfig["reference_transaction_adjustment"];

export const HelperRefrenceTransaction = async (tx, reference_transaction, data, reference) => {
  var result = [];

  if (!reference) throw new Error("reference helper error : reference is required");

  if (reference_transaction && reference_transaction.length > 0) {
    for (const element of reference_transaction) {
      element.reference = reference;
      element.reference_id = data.unique_id;
      element.created_by = data.created_by;

      const UpsertRefTrx = await new ServiceRefrenceTransaction(element).upsert(tx);

      result.push(UpsertRefTrx);
    }
  }

  return result;
};

export const HelperGetTransactionRef = async (reference, existingData) => {
  const trails = await ReferenceTransactionAdjustmentModel.findMany({
    where: { reference, reference_id: existingData.unique_id },
    orderBy: { version: "desc" },
    include: config.includes,
  });

  existingData.reference_transaction = trails ?? null;

  return trails;
};

export const GetRefTransaction = async (existingData) => {
  existingData.data_reference = null;

  if (existingData.reference_id) {
    switch (existingData.reference) {
      case "po":
        const findPO = await PurchaseOrder.findUnique({ where: { unique_id: existingData.reference_id } });
        existingData.data_reference = findPO ?? null;
        break;
      case "canvassing":
        const findCanvassing = await CanvassingModel.findUnique({ where: { unique_id: existingData.reference_id } });
        existingData.data_reference = findCanvassing ?? null;
        break;
      case "invoice":
        const findInvoice = await InvoicesModel.findUnique({
          where: { unique_id: existingData.reference_id },
        });
        existingData.data_reference = findInvoice ?? null;
        break;

      default:
        break;
    }
  }
};
