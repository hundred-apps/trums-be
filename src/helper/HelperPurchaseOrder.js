import InvoicesModel from "../models/finance_management/InvoicesModel";
import { ServiceInvoices } from "../services/finance_management/Invoices";
import { HelperGetFiles } from "./HelperFiles";
import { HelperGetTrails } from "./HelperItemRequestTrail";
import { GetPaymentTerms } from "./HelperPaymentTerms";
import { RelationPoOrderbank } from "./HelperPoOrderBank";
import { HelperGetTransactionRef } from "./HelperRefrenceTransaction";

export const PurchaseOrderRelation = async (existingData) => {
  existingData.reference_data = [];
  const findFiles = await HelperGetFiles("purchase_order", existingData.unique_id);
  existingData.files = findFiles;

  await HelperGetTrails("po", existingData);
  await HelperGetTransactionRef("po", existingData);
  await RelationPoOrderbank("purchase_order", existingData);
  await GetPaymentTerms(existingData, "po");

  const findInvoices = await InvoicesModel.findMany({
    where: { reference: { in: ["purchase_order", "sales"] }, reference_id: existingData.unique_id },
  });
  if (findInvoices.length >= 1) existingData.reference_data = findInvoices;
};
