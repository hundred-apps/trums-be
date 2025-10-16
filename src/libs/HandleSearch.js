import TableConfig from "../config/TableConfig";
import { GetInquirySource } from "../helper/HelperCanvassing";
import { HelperGetFiles } from "../helper/HelperFiles";
import { HelperInvoiceRefence } from "../helper/HelperInvoice";
import { HelperGetTrails, HelperRelationGetTrails, HelperTrailQuantity } from "../helper/HelperItemRequestTrail";
import { HelperPricetagCondition, HelperRefrencePricetag } from "../helper/HelperPricetag";
import { GetRefTransaction } from "../helper/HelperRefrenceTransaction";
import { attachInquirySource } from "../helper/HelperSearch";
import InquiriesModel from "../models/inventory_management/InquiriesModel";
import { handleKeyword, handleColumn2 } from "./HandleColumnSearch";

function HandleFilter(input) {
  const output = {};

  for (const key in input) {
    const value = input[key];

    if (typeof value === "object" && value !== null) {
      const result = {};

      if ("min" in value) {
        result.gte = value.min;
      }

      if ("max" in value) {
        result.lte = value.max;
      }

      if ("min" in value && "max" in value && value.min > value.max) {
        throw new Error(`min lebih besar dari max`);
      }

      output[key] = Object.keys(result).length > 0 ? result : value;
    } else {
      output[key] = value;
    }
  }

  return output;
}

export const handleTableSearch = async (table, column, keyword, sort, skip, limit, filter) => {
  const config = TableConfig[table];
  let order = sort ? { [sort.column]: sort.order?.toLowerCase() ?? "desc" } : {};
  const InquiryCanvassing = [];

  if (!config) throw new Error(`Table configuration not found for ${table}`);

  const dataColumn = await handleColumn2(column, config.oneToMany, config.oneToOne);
  let orConditions = [];

  if (keyword) {
    orConditions = handleKeyword(config.searchFields, keyword);
  }

  var searchConditions = {
    OR: [...(orConditions.length ? orConditions : [])],
    AND: [],
  };

  if (dataColumn) {
    // handle canvassing jika ada type untuk inquiries
    if (table === "canvassing" && dataColumn.some((d) => d.inquiries)) {
      for (const col of dataColumn) {
        if (col.inquiries) {
          const findInquiry = await InquiriesModel.findMany({
            where: col.inquiries,
            select: { unique_code: true },
          });
          InquiryCanvassing.push(...findInquiry.map((f) => f.unique_code));
          delete col.inquiries;
        }
      }
    }

    searchConditions = { ...searchConditions, ...Object.assign({}, ...dataColumn) };

    const srcDocs = searchConditions.source_document?.in || [];

    searchConditions.source_document = {
      in: srcDocs.length ? srcDocs.filter((src) => InquiryCanvassing.includes(src)) : [...InquiryCanvassing],
    };
  }

  if (filter) {
    const newFilter = HandleFilter(filter);

    if (Object.keys(newFilter).length > 0) {
      searchConditions.AND.push(newFilter);
    }
  }

  const file = [
    "people",
    "recruitments",
    "invoices",
    "transactions",
    "catalogues",
    "offers",
    "inventory_movement",
    "canvassing",
    "purchase_request",
    "inquiries",
    "purchase_order",
  ];

  const queryOptions = {
    orderBy: order,
    include: config.includes,
    skip: +skip,
    take: +limit,
  };

  if (searchConditions.OR.length === 0) delete searchConditions.OR;

  if (Object.keys(searchConditions).length > 0) {
    queryOptions.where = searchConditions;
  }

  const data = await config.model.findMany(queryOptions);

  var result = [];
  if (file.includes(table)) {
    for (const element of data) {
      const findFiles = await HelperGetFiles(table, element.unique_id);
      element.files = findFiles;

      result.push(element);
    }
  } else {
    result = data;
  }

  if (table === "pricetag") {
    if (result.length > 0)
      for (const e of result) {
        if (e.pricetag_condition) e.pricetag_condition = await HelperPricetagCondition(e.pricetag_condition);
        await HelperRefrencePricetag(e);
      }
  } else if (table === "pricetag_item") {
    if (result.length > 0) {
      for (const e of result) {
        if (e.pricetag.pricetag_condition)
          e.pricetag.pricetag_condition = await HelperPricetagCondition(e.pricetag.pricetag_condition);
      }
    }
  } else if (table === "inventories") {
    if (result.length > 0) {
      for (const e of result) {
        await HelperTrailQuantity(e.unique_id, e);
      }
    }
  } else if (table === "purchase_request") {
    if (result.length > 0) {
      for (const e of result) {
        await HelperGetTrails("pr", e);
      }
    }
  } else if (table === "item_request_trail") {
    if (result.length > 0) {
      for (const e of result) {
        await HelperRelationGetTrails(e);
      }
    }
  } else if (table === "reference_transaction_adjustment") {
    if (result.length > 0) {
      for (const e of result) {
        await GetRefTransaction(e);
      }
    }
  } else if (table === "invoices") {
    for (const item of result) {
      const enrichedData = await HelperInvoiceRefence(item);
    }
  } else if (table === "pricetag_item") {
    for (const item of result) {
      if (item.pricetag_item && item.pricetag_item.length > 0) {
        for (const v of item.pricetag_item) {
          await HelperRelationGetTrails(v);
        }
      }
    }
  } else if (table === "canvassing") {
    for (const item of result) {
      await GetInquirySource(item);
    }
  }

  const total = await config.model.count({
    ...(queryOptions.where && { where: queryOptions.where }),
  });
  return {
    result,
    total,
    total_page: Math.ceil(total / +limit), // Gunakan total data
  };
};
