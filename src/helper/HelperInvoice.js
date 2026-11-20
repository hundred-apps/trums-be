import TransactionItemsModel from "../models/finance_management/TransactionItemsModel";
import PurchaseOrderItemModel from "../models/PurchaseOrderItemModel";
import PurchaseOrder from "../models/PurchaseOrderModel";
import ReferenceTransactionAdjustmentModel from "../models/ReferenceTransactionAdjustmentModel";
import CanvassingItemModel from "../models/scm/CanvassingItemModel";
import CanvassingModel from "../models/scm/CanvassingModel";
import TransactionRecapsItemsModels from "../models/TransactionRecapsItemModel";
import TransactionRecaps from "../models/TransactionRecapsModel";
import { CatalogueExample } from "../services/Catalogues";
import { HelperGetFiles } from "./HelperFiles";
import { RelationPoOrderbank } from "./HelperPoOrderBank";
import { getReferencePricetagItem } from "./HelperPricetagItem";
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
          include: {
            purchase_order_item: {
              include: {
                pricetag_item: true,
              },
            },
          },
        });

        if (relatedData) {
          if (relatedData.purchase_order_item.length > 0) {
            for (const element of relatedData.purchase_order_item) {
              if (element.pricetag_item) {
                // getReferencePricetagItem(element.pricetag_item);
                const findRef = await CanvassingItemModel.findUnique({
                  where: { unique_id: element.pricetag_item.reference_id },
                  include: {
                    canvassing: {
                      select: {
                        unique_id: true,
                        source_document: true,
                      },
                    },
                  },
                });

                if (findRef) element.pricetag_item.data_reference = findRef;
              }
            }
          }
          relatedData.canvassing = null;

          const canvassingList = await CanvassingModel.findFirst({
            where: { reference: "so", reference_id: relatedData.unique_id },
          });

          if (canvassingList) {
            const findAdj = await ReferenceTransactionAdjustmentModel.findMany({
              where: {
                reference: "canvassing",
                reference_id: canvassingList.unique_id,
              },
              include: {
                adjustments_transaction: true,
              },
            });

            canvassingList.reference_transaction = findAdj;

            relatedData.canvassing = canvassingList;
          }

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
