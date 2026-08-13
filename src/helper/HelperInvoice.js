import TransactionItemsModel from "../models/finance_management/TransactionItemsModel";
import PurchaseOrderItemModel from "../models/PurchaseOrderItemModel";
import PurchaseOrder from "../models/PurchaseOrderModel";
import CanvassingModel from "../models/scm/CanvassingModel";
import TransactionRecapsItemsModels from "../models/TransactionRecapsItemModel";
import TransactionRecaps from "../models/TransactionRecapsModel";
import { CatalogueExample } from "../services/Catalogues";
import { HelperGetFiles } from "./HelperFiles";
import { RelationPoOrderbank } from "./HelperPoOrderBank";
import { PurchaseOrderRelation } from "./HelperPurchaseOrder";
import { HelperGetTransactionRef } from "./HelperRefrenceTransaction";

export const HelpeInvoiceRelation = async (existingData) => {
  if (existingData.approved) {
    existingData.approved.position_name = existingData.approved.position?.name ?? null;

    delete existingData.approved.position;
  }
  await HelperInvoiceRefence(existingData);
  const findFiles = await HelperGetFiles("invoices", existingData.unique_id);
  existingData.files = findFiles;
  await HelperGetTransactionRef("invoice", existingData);
  await RelationPoOrderbank("invoice", existingData);
};

export const HelperInvoiceRefence = async (existingData) => {
  let relatedData = null;
  existingData.data_reference = null;
  existingData.data_reference.canvassing = null;

  if (existingData?.reference && existingData?.reference_id) {
    switch (existingData.reference) {
      case "transaction_recap":
        relatedData = await TransactionRecaps.findUnique({ where: { unique_id: existingData.reference_id } });
        if (relatedData) existingData.data_reference = relatedData;

        if (existingData.invoice_item) {
          for (const e of existingData.invoice_item) {
            const item = await HelperInvoiceItemRefence(e, existingData.reference);
          }
        }

        break;
      case "purchase_order":
      case "sales":
        relatedData = await PurchaseOrder.findUnique({
          where: { unique_id: existingData.reference_id },
          include: { purchase_order_item: true },
        });
        if (relatedData) {
          const canvassingList = await CanvassingModel.findFirst({
            where: { reference: "so", reference_id: relatedData.unique_id },
          });

          if (canvassingList) relatedData.canvassing = canvassingList;

          existingData.data_reference = relatedData;
        }

        if (existingData.invoice_item) {
          for (const e of existingData.invoice_item) {
            const item = await HelperInvoiceItemRefence(e, existingData.reference);
            await PurchaseOrderRelation(e);
          }
        }

        break;

      default:
        relatedData = await new CatalogueExample({ unique_id: existingData.reference_id }).get();
        if (relatedData) existingData.catalogue = relatedData;
        break;
    }
  }

  const findHistory = await TransactionItemsModel.findMany({
    where: {
      reference_id: existingData.unique_id,
    },
    include: {
      transaction: true,
    },
  });

  if (findHistory) {
    existingData.history_payment = findHistory;
  } else {
    existingData.history_payment = null;
  }

  return existingData;
};

export const HelperInvoiceItemRefence = async (existingData, reference) => {
  let relatedData = null;
  existingData.data_reference = null;

  if (existingData.item_id) {
    switch (reference) {
      case "transaction_recap":
        relatedData = await TransactionRecapsItemsModels.findUnique({ where: { unique_id: existingData.item_id } });
        if (relatedData) existingData.data_reference = relatedData;
        break;
      case "purchase_order":
        relatedData = await PurchaseOrderItemModel.findUnique({ where: { unique_id: existingData.item_id } });
        if (relatedData) existingData.data_reference = relatedData;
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
