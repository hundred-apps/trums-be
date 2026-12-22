import { HelperInvoiceRefence } from "./HelperInvoice";
import { HelperGetTrails, HelperRelationGetTrails, HelperTrailQuantity, VendorTrails } from "./HelperItemRequestTrail";
import { HelperPricetagCondition, HelperRefrencePricetag, PricetagRelation } from "./HelperPricetag";
import { GetRefTransaction, HelperGetTransactionRef } from "./HelperRefrenceTransaction";
import { CanvassingRelation, GetReferenceCanvassing } from "./HelperCanvassing";
import { HelperGetFiles } from "./HelperFiles";
import { InquiriesGetRelation, RelationInquiries } from "./HelperInquiries";
import { ReferenceMoveItem } from "./HelperInventoryMoveItem";
import { GetPaymentTerms, HelperRefPaymentTerms } from "./HelperPaymentTerms";
import { PurchaseOrderRelation } from "./HelperPurchaseOrder";
import CanvassingItemModel from "../models/scm/CanvassingItemModel";
import CanvassingVendorModel from "../models/scm/CanvassingVendorModel";
import CanvassingModel from "../models/scm/CanvassingModel";
import { TotalCanvassingVendor } from "./HelperItemRequest";
import PriceTagModel from "../models/PricetagModel";
import { GetManyReferenceChecklist } from "./HelperChecklist";
import { getReferencePricetagItem } from "./HelperPricetagItem";
import { findReferenceAccountMapping } from "./HelperAccountMapping";
import { findReferenceTransactionItemReference } from "./HelperTransactionItemReference";
import { RelationTransactionItem } from "./HelperTransactionItem";
import { FindFilesPeople } from "./HelperPeople";
import { getPurchaseOrderItemStatus } from "./HelperPurchaseOrderItem";
import { GetStatusInvoiceInvMove } from "./HelperInventoryMovement";

const file = [
  "people",
  "recruitments",
  "transactions",
  "catalogues",
  "offers",
  "inventory_movement",
  "canvassing",
  "purchase_request",
  "inquiries",
  "purchase_order",
  "pricetag",
  "canvassing_item",
  "canvassing_vendor",
  "item_request",
  "inspections",
  "inspection_item",
  "maintenances",
  "maintenance_item",
  "inventories",
  "inventory_movement_item",
  "transaction_items",
  "comments",
  "contacts",
];

export const HelperFilter = async (input, filterManual) => {
  const output = {};

  const castValue = (val) => {
    if (typeof val === "string" && val !== "" && !isNaN(val)) {
      return Number(val);
    }
    return val;
  };

  for (const key in input) {
    // Jangan masukkan filter manual
    if (filterManual && filterManual.includes(key)) {
      continue;
    }

    const value = input[key];

    if (typeof value === "object" && value !== null) {
      const hasMin = "min" in value;
      const hasMax = "max" in value;

      if (hasMin || hasMax) {
        const result = {};

        if (hasMin) result.gte = castValue(value.min);
        if (hasMax) result.lte = castValue(value.max);

        if (hasMin && hasMax && result.gte > result.lte) {
          throw new Error(`min lebih besar dari max`);
        }

        output[key] = result;
      } else {
        output[key] = await HelperFilter(value);
      }
    } else {
      output[key] = value;
    }
  }

  return output;
};

const loadInvoiceRelations = async (invoices) => {
  for (const invoice of invoices) {
    // Keep attachment failures independent of the order and the rest of the page.
    try {
      invoice.files = invoice.unique_id ? await HelperGetFiles("invoices", invoice.unique_id) : [];
    } catch (error) {
      invoice.files = [];
      console.error("[invoice-search] files", invoice.unique_id, error.code || error.name);
    }

    try {
      await HelperInvoiceRefence(invoice);
    } catch (error) {
      console.error("[invoice-search] reference", invoice.unique_id, invoice.reference_id, error.code || error.name);
    }
  }
};

export const HelperRelation = async (data, table, reference) => {
  if (table === "invoices") return loadInvoiceRelations(data);

  try {
    if (data.length > 0) {
      if (file.includes(table)) {
        for (const element of data) {
          const findFiles = await HelperGetFiles(table, element.unique_id);
          element.files = findFiles;
        }
      }

      if (table === "pricetag") {
        for (const e of data) {
          if (e.pricetag_condition) e.pricetag_condition = await HelperPricetagCondition(e.pricetag_condition);
          await PricetagRelation(e);

          // await HelperRefrencePricetag(e);
        }
      } else if (table === "pricetag_item") {
        for (const e of data) {
          const findFiles = await HelperGetFiles("pricetag_item", e.unique_id);
          e.files = findFiles;

          if (e.pricetag) {
            const findFiles = await HelperGetFiles("pricetag", e.pricetag.unique_id);
            e.pricetag.files = findFiles;

            await HelperRefrencePricetag(e.pricetag);
            await GetPaymentTerms(e.pricetag, "offer");
          }

          if (e.pricetag.pricetag_condition) {
            e.pricetag.pricetag_condition = await HelperPricetagCondition(e.pricetag.pricetag_condition);
          }

          await getReferencePricetagItem(e);
          await HelperGetTransactionRef("pricetag_item", e);
        }
      } else if (table === "inventories") {
        for (const e of data) {
          await HelperTrailQuantity(e.unique_id, e);
        }
      } else if (table === "purchase_request") {
        for (const e of data) {
          await HelperGetTrails("pr", e);
        }
      } else if (table === "item_request_trail") {
        for (const e of data) {
          await HelperRelationGetTrails(e);
          await VendorTrails(e);
        }
      } else if (table === "reference_transaction_adjustment") {
        for (const e of data) {
          await GetRefTransaction(e);
        }
      } else if (table === "canvassing") {
        for (const item of data) {
          await CanvassingRelation(item);
        }
      } else if (table === "canvassing_item") {
        for (const item of data) {
          if (item.canvassing) {
            await GetReferenceCanvassing(item.canvassing);

            await CanvassingRelation(item.canvassing);
          }

          if (item?.canvassing_vendor && item?.canvassing_vendor.length > 0) {
            for (const vendor of item.canvassing_vendor) {
              if (item.canvassing) {
                await CanvassingRelation(item.canvassing);
              }
            }
          }
        }
      } else if (table === "canvassing_vendor") {
        for (const item of data) {
          await HelperGetTransactionRef("canvassing_vendor", item);
          await GetReferenceCanvassing(item);

          if (item.canvassing_item) {
            if (item.canvassing_item.canvassing) {
              await CanvassingRelation(item.canvassing_item.canvassing);
            }
          }
        }
      } else if (table === "inquiries") {
        for (const item of data) {
          await RelationInquiries(item, reference);
          await InquiriesGetRelation(item, reference);
        }
      } else if (table === "inventory_movement") {
        for (const item of data) {
          await GetStatusInvoiceInvMove(item);
        }
      } else if (table === "inventory_movement_item") {
        for (const item of data) {
          await ReferenceMoveItem(item);
        }
      } else if (table === "payment_terms") {
        for (const item of data) {
          await HelperRefPaymentTerms(item);
        }
      } else if (table === "purchase_order") {
        for (const item of data) {
          await PurchaseOrderRelation(item);
        }
      } else if (table === "purchase_order_item") {
        for (const item of data) {
          const cekStatus = await getPurchaseOrderItemStatus(item);

          if (item?.pricetag_item?.pricetag) {
            await HelperRefrencePricetag(item?.pricetag_item?.pricetag);
          }

          if (item?.pricetag_item?.reference_id) {
            await getReferencePricetagItem(item.pricetag_item);
          }
        }
      } else if (table === "item_request") {
        for (const item of data) {
          await TotalCanvassingVendor(item);
        }
      } else if (table === "inspections") {
        for (const item of data) {
          if (item.inspection_item && item.inspection_item.length > 0) {
            for (const inspectionItem of item.inspection_item) {
              const findItemFiles = await HelperGetFiles("inspection_item", inspectionItem.unique_id);
              inspectionItem.files = findItemFiles;
            }
          }
        }
      } else if (table === "maintenances") {
        for (const item of data) {
          await GetManyReferenceChecklist("maintenances", item);
        }
      } else if (table === "account_mappings") {
        for (const item of data) {
          await findReferenceAccountMapping(item);
        }
      } else if (table === "accounts") {
        for (const item of data) {
          if (item.account_mappings) {
            for (const account_mapping of item.account_mappings) {
              await findReferenceAccountMapping(account_mapping);
            }
          }
        }
      } else if (table === "transaction_item_reference") {
        for (const item of data) {
          await findReferenceTransactionItemReference(item);
        }
      } else if (table === "transaction_items") {
        for (const item of data) {
          await RelationTransactionItem(item);
        }
      } else if (table === "account_roles") {
        for (const item of data) {
          if (item.account_mappings.length > 0) {
            for (const mapping of item.account_mappings) {
              await findReferenceAccountMapping(mapping);
            }
          }
        }
      }
      // else if (table === "people") {
      //   for (const item of data) {
      //     for (const existingData of item) {
      //       await FindFilesPeople(existingData);
      //     }
      //   }
      // }
    }
  } catch (error) {
    // console.log("ERROR ", error);
  }
};

export const Sanitize = async (text) => {
  return text
    .replace(/[^a-zA-Z0-9\s]/g, "") // Hapus underscore juga
    .replace(/\s+/g, " ")
    .trim();
};

export const buildOrderBy = (sort, sortManual) => {
  if (sort === null && !sort?.column) return {};
  if (sort.column === "total_canvassing_vendor") return {};

  if (sort.column === "total_item") {
    return {
      inventory_movement_item: {
        _count: sort.order?.toLowerCase() ?? "desc",
      },
    };
  }

  const order = sort.order?.toLowerCase() ?? "desc";
  const path = sort.column.split(".");

  // 🔹 kalau nested
  if (path.length >= 1) {
    // 🔥 handle khusus prefix source
    if (sortManual.includes(path[0])) {
      return {};
    }

    // 🔹 selain source (general nested)
    return path.reduceRight((acc, key) => ({ [key]: acc }), order);
  }

  // 🔹 kalau bukan nested
  return { [sort.column]: order };
};

const getValue = (obj, path) => {
  const columnPath = Array.isArray(path) ? path : path.includes(".") ? path.split(".") : [path];

  return columnPath.reduce((o, key) => o?.[key], obj);
};

export const dynamicSortForManual = (column, order = "asc", sortManual) => {
  const path = column.includes(".") ? column.split(".") : [column];

  if (sortManual.includes(path[0])) {
    return (a, b) => {
      const valA = getValue(a, path);
      const valB = getValue(b, path);

      // handle null / undefined
      if (valA == null && valB == null) return 0;
      if (valA == null) return 1;
      if (valB == null) return -1;

      // string
      if (typeof valA === "string" && typeof valB === "string") {
        return order === "asc" ? valA.localeCompare(valB) : valB.localeCompare(valA);
      }

      // number / timestamp
      return order === "asc" ? valA - valB : valB - valA;
    };
  }

  // fallback kalau tidak termasuk sortManual
  return () => 0;
};
