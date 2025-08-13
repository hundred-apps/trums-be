import TableConfig from "../config/TableConfig";
import { HelperGetFiles } from "../helper/HelperFiles";
import AddressModel from "../models/AddressModel";
import CataloguesModel from "../models/CataloguesModel";
import ContactModel from "../models/ContactModel";
import DepartementsModel from "../models/DepartementsModel";
import InquiriesModel from "../models/inventory_management/InquiriesModel";
import InventoriesModel from "../models/inventory_management/InventoriesModel";
import InventoriyMovementModel from "../models/inventory_management/InventoriesMovementModel";
import InventoriyMovementItemModel from "../models/inventory_management/InventoryMovementItemModel";
import ItemRequestModel from "../models/ItemRequestModel";
import InspectionModel from "../models/maintenances/InspectionModel";
import PeopleModel from "../models/PeopleModel";
import PositionModel from "../models/PositionModel";
import PurchaseOrder from "../models/PurchaseOrderModel";
import PricelistModel from "../models/sales/PricelistModel";
import PurchaseRequestModel from "../models/scm/PurchaseRequestModel";
import TransactionRecapsItemsModels from "../models/TransactionRecapsItemModel";
import TransactionRecaps from "../models/TransactionRecapsModel";
import UnitsModel from "../models/UnitsModel";
import { ServicesPeople } from "../services/human_capital/People";
import { ServicesInquiries } from "../services/inventory_management/Inquiries";
import { handleKeyword, handleColumn, handleColumn2 } from "./HandleColumnSearch";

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

  if (!config) throw new Error(`Table configuration not found for ${table}`);

  const dataColumn = await handleColumn2(column, config.oneToMany, config.oneToOne);
  let orConditions = [];

  if (keyword) {
    orConditions = handleKeyword(config.searchFields, keyword);
  }

  const searchConditions = {
    AND: [...(orConditions.length ? [{ OR: orConditions }] : [])],
  };
  if (dataColumn) searchConditions.AND.push(dataColumn);

  if (filter) {
    const newFilter = HandleFilter(filter);
    searchConditions.AND.push(newFilter);
  }

  const file = ["invoices", "transactions", "catalogues"];

  const data = await config.model.findMany({
    where: searchConditions,
    orderBy: order,
    include: config.includes,
    skip: +skip,
    take: +limit,
  });

  var result = [];
  if (file.includes(table)) {
    for (const element of data) {
      const findFiles = await HelperGetFiles(element.unique_id);

      element.files = findFiles;

      result.push(element);
    }
  } else {
    result = data;
  }

  const total = await config.model.count({ where: searchConditions });

  return {
    result,
    total,
    total_page: Math.ceil(total / +limit), // Gunakan total data
  };
};
