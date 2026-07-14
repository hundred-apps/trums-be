import TableConfig from "../config/TableConfig";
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

export const search = async (table, keyword = "", column = null, sort, skip, limit) => {
  let order = sort ? { [sort.column]: sort.order?.toLowerCase() ?? "desc" } : {};
  let result, total, searchConditions, isOneToMany, isOneToOne;

  switch (table) {
    case "catalogues":
      isOneToMany = [
        "inventories_catalogue",
        "inventories_location",
        "item_request",
        "tax_item",
        "offer_item_vendor",
        "bill_item",
        "invoice_item",
        "order_item",
        "inquiries",
      ];
      isOneToOne = ["people", "brand"];
      var dataColumn = await handleColumn2(column, isOneToMany, isOneToOne);
      var orConditions = [];

      if (keyword) {
        orConditions = handleKeyword(["name", "unique_code", "brand.name"], keyword);
      }

      searchConditions = {
        AND: [...(orConditions.length ? [{ OR: orConditions }] : [])],
      };
      if (dataColumn) searchConditions.AND.push(dataColumn);

      result = await CataloguesModel.findMany({
        where: searchConditions,
        orderBy: order,
        include: {
          brand: {
            select: {
              name: true,
            },
          },
          bill_item: true,
          order_item: true,
          purchase_order_item: true,
          tax_item: true,
          inventories_catalogue: true,
          inventories_location: true,
          invoice_item: true,
          item_request: true,
          offer_item_vendor: true,
          files: true,
        },
        skip: +skip,
        take: +limit,
      });

      total = await CataloguesModel.count({ where: searchConditions });
      break;

    case "contacts":
      isOneToMany = ["address", "purchase_order", "purchase_order_item"];
      isOneToOne = ["people", "brand"];

      var dataColumn = await handleColumn2(column, isOneToMany, isOneToOne);
      var orConditions = []; // Pastikan orConditions selalu terdefinisi

      if (keyword) {
        orConditions = handleKeyword(["name", "email", "phone", "website", "title", "tags"], keyword);
      }

      searchConditions = {
        AND: [...(orConditions.length ? [{ OR: orConditions }] : [])],
      };
      if (dataColumn) searchConditions.AND.push(dataColumn);

      result = await ContactModel.findMany({
        where: searchConditions,
        orderBy: order,
        include: {
          people_internal: true,
          address: true,
          purchase_order: true,
        },
        skip: +skip,
        take: +limit,
      });

      total = await ContactModel.count({
        where: searchConditions,
      });

      break;

    case "units":
      isOneToMany = ["inventories", "item_request"];
      isOneToOne = ["people"];

      var dataColumn = await handleColumn2(column, isOneToMany, isOneToOne);
      var orConditions = []; // Pastikan orConditions selalu terdefinisi

      if (keyword) {
        orConditions = handleKeyword(
          ["name", "inventories.some.unit_name", "item_request.some.catalogue_name"],
          keyword,
        );
      }

      searchConditions = {
        AND: [...(orConditions.length ? [{ OR: orConditions }] : [])],
      };
      if (dataColumn) searchConditions.AND.push(dataColumn);

      result = await UnitsModel.findMany({
        where: searchConditions,
        orderBy: order,
        include: {
          item_request: true,
          inventories: true,
        },
        skip: +skip,
        take: +limit,
      });

      total = await UnitsModel.count({
        where: searchConditions,
      });
      break;

    case "item_request":
      isOneToMany = ["canvassing_item"];
      isOneToOne = ["people", "catalogue", "inventory", "unit", "inquiry", "purchase_request"];

      var dataColumn = await handleColumn2(column, isOneToMany, isOneToOne);
      var orConditions = []; // Pastikan orConditions selalu terdefinisi

      if (keyword) {
        orConditions = handleKeyword(
          ["catalogue_name", "unit_name", "description", "catalogue.name", "unit.name"],
          keyword,
        );
      }

      searchConditions = {
        AND: [...(orConditions.length ? [{ OR: orConditions }] : [])],
      };
      if (dataColumn) searchConditions.AND.push(dataColumn);

      result = await ItemRequestModel.findMany({
        where: searchConditions,
        orderBy: order,
        include: {
          canvassing_item: true,
          catalogue: true,
          unit: true,
          inventory: {
            include: {
              catalogue: true,
            },
          },
          inquiry: true,
          purchase_request: true,
        },
        skip: +skip,
        take: +limit,
      });

      total = await ItemRequestModel.count({
        where: searchConditions,
      });
      break;

    case "address":
      isOneToMany = ["bills", "deliveries", "purchase_order"];
      isOneToOne = ["people", "contact", "villages", "coordinates"];

      var dataColumn = await handleColumn2(column, isOneToMany, isOneToOne);
      var orConditions = []; // Pastikan orConditions selalu terdefinisi

      if (keyword) {
        orConditions = handleKeyword(
          ["contact_name", "address_name", "street", "village", "city", "regency", "province", "country"],
          keyword,
        );
      }

      searchConditions = {
        AND: [...(orConditions.length ? [{ OR: orConditions }] : [])],
      };
      if (dataColumn) searchConditions.AND.push(dataColumn);

      result = await AddressModel.findMany({
        where: searchConditions,
        orderBy: order,
        include: {
          villages: {
            include: {
              districts: {
                include: {
                  regencies: {
                    include: {
                      province: true,
                    },
                  },
                },
              },
            },
          },
        },
        skip: +skip,
        take: +limit,
      });

      total = await AddressModel.count({
        where: searchConditions,
      });
      break;

    case "transaction_recaps":
      isOneToMany = ["transaction_recaps_item"];
      isOneToOne = ["people", "contacts"];

      var dataColumn = await handleColumn2(column, isOneToMany, isOneToOne);
      var orConditions = []; // Pastikan orConditions selalu terdefinisi

      if (keyword) {
        orConditions = handleKeyword(
          ["contact_name", "transaction_recaps_item.some.location_name", "transaction_recaps_item.some.inventory_name"],
          keyword,
        );
      }

      searchConditions = {
        AND: [...(orConditions.length ? [{ OR: orConditions }] : [])],
      };
      if (dataColumn) searchConditions.AND.push(dataColumn);

      result = await TransactionRecaps.findMany({
        where: searchConditions,
        orderBy: order,
        include: {
          contacts: true,
          transaction_recaps_item: {
            include: {
              inventory: true,
              location: true,
              inventory_movement: true,
            },
          },
        },
        skip: +skip,
        take: +limit,
      });

      total = await TransactionRecaps.count({
        where: searchConditions,
      });
      break;

    case "transaction_recaps_item":
      isOneToMany = [];
      isOneToOne = ["transaction_recaps", "inventory_movement", "location", "inventory"];

      var dataColumn = await handleColumn2(column, isOneToMany, isOneToOne);
      var orConditions = []; // Pastikan orConditions selalu terdefinisi

      if (keyword) {
        orConditions = handleKeyword(
          ["inventory_name", "location_name", "inventory.contact_name", "inventory.unit_name"],
          keyword,
        );
      }

      searchConditions = {
        AND: [...(orConditions.length ? [{ OR: orConditions }] : [])],
      };
      if (dataColumn) searchConditions.AND.push(dataColumn);

      result = await TransactionRecapsItemsModels.findMany({
        where: searchConditions,
        orderBy: order,
        include: {
          inventory: {
            include: {
              catalogue: true,
            },
          },
          inventory_movement: true,
          location: true,
          transaction_recaps: true,
        },
        skip: +skip,
        take: +limit,
      });

      total = await TransactionRecapsItemsModels.count({
        where: searchConditions,
      });
      break;

    // INVENTORIES MANAGEMENT
    case "inventories":
      isOneToMany = ["inventory_movement_item", "item_request"];
      isOneToOne = ["catalogue", "location", "unit", "contact", "inspection_item", "maintenances", "stok_opname_item"];
      var dataColumn = await handleColumn2(column, isOneToMany, isOneToOne);
      var orConditions = []; // Pastikan orConditions selalu terdefinisi

      if (keyword) {
        orConditions = handleKeyword(
          ["unique_code", "unit_name", "unit.name", "catalogue.name", "location.name"],
          keyword,
        );
      }

      searchConditions = {
        AND: [...(orConditions.length ? [{ OR: orConditions }] : [])],
      };

      if (dataColumn) searchConditions.AND.push(dataColumn);

      result = await InventoriesModel.findMany({
        where: searchConditions,
        orderBy: order,
        include: {
          catalogue: true,
          unit: true,
          location: true,
          inventory_movement_item: true,
          item_request: true,
        },
        skip: +skip,
        take: +limit,
      });

      total = await InventoriesModel.count({
        where: searchConditions,
      });

      break;

    case "inquiries":
      isOneToMany = ["item_request"];
      isOneToOne = ["people", "location"];

      var dataColumn = await handleColumn2(column, isOneToMany, isOneToOne);
      var orConditions = [];

      if (keyword) {
        orConditions = handleKeyword(["description", "item_request.some.catalogue_name", "location.name"], keyword);
      }

      searchConditions = {
        AND: [...(orConditions.length ? [{ OR: orConditions }] : [])],
      };
      if (dataColumn) searchConditions.AND.push(dataColumn);

      result = await InquiriesModel.findMany({
        where: searchConditions,
        orderBy: order,
        include: {
          item_request: true,
        },
        skip: +skip,
        take: +limit,
      });

      for (const data of result) {
        const inquiries = await new ServicesInquiries();
        await inquiries.processGet(data);
      }

      total = await InquiriesModel.count({
        where: searchConditions,
      });

      break;

    case "inventory_movement":
      isOneToMany = ["inventory_movement_item"];
      isOneToOne = ["people", "address", "delivery"];

      var dataColumn = await handleColumn2(column, isOneToMany, isOneToOne);
      var orConditions = [];

      if (keyword) {
        orConditions = handleKeyword(["unique_code", "from_name", "to_name", "address.address_name"], keyword);
      }

      searchConditions = {
        AND: [...(orConditions.length ? [{ OR: orConditions }] : [])],
      };
      if (dataColumn) searchConditions.AND.push(dataColumn);

      result = await InventoriyMovementModel.findMany({
        where: searchConditions,
        orderBy: order,
        include: {
          address: true,
          delivery: true,
          inventory_movement_item: {
            include: {
              inventory: {
                include: {
                  catalogue: true,
                },
              },
            },
          },
          files: true,
        },
        skip: +skip,
        take: +limit,
      });

      total = await InventoriyMovementModel.count({
        where: searchConditions,
      });

      break;

    case "inventory_movement_item":
      isOneToMany = [];
      isOneToOne = ["people", "inventory", "inventory_movement", "contacts"];
      var dataColumn = await handleColumn2(column, isOneToMany, isOneToOne);
      var orConditions = []; // Pastikan orConditions selalu terdefinisi

      if (keyword) {
        orConditions = handleKeyword(
          [
            "quantity",
            "inventory_movement.from_name",
            "inventory_movement.to_name",
            "inventory_movement.address.some.address_name",
          ],
          keyword,
        );
      }

      searchConditions = {
        AND: [...(orConditions.length ? [{ OR: orConditions }] : [])],
      };
      if (dataColumn) searchConditions.AND.push(dataColumn);

      result = await InventoriyMovementItemModel.findMany({
        where: searchConditions,
        orderBy: order,
        include: {
          inventory_movement: true,
          inventory: {
            include: {
              catalogue: true,
            },
          },
        },
        skip: +skip,
        take: +limit,
      });

      total = await InventoriyMovementItemModel.count({
        where: searchConditions,
      });

      break;
    // INVENTORIES MANAGEMENT END

    // HUMAN CAPITAL
    case "people":
      isOneToMany = ["companies", "contacts", "maintenances"];
      isOneToOne = [];

      var dataColumn = await handleColumn2(column, isOneToMany, isOneToOne);
      var orConditions = []; // Pastikan orConditions selalu terdefinisi

      if (keyword) {
        orConditions = handleKeyword(
          ["name", "email", "phone", "position.name", "address.some.address_name", "departement.name"],
          keyword,
        );
      }

      searchConditions = {
        AND: [...(orConditions.length ? [{ OR: orConditions }] : [])],
      };

      if (dataColumn) searchConditions.AND.push(dataColumn);

      result = await PeopleModel.findMany({
        where: searchConditions,
        orderBy: order,
        include: {
          contacts: true,
          address: true,
          companies: true,
          departement: true,
          position: true,
        },
        skip: +skip,
        take: +limit,
      });

      const user = await new ServicesPeople();

      for (const element of result) {
        await user.processData(element);
      }

      total = await PeopleModel.count({
        where: searchConditions,
      });

      break;

    case "positions":
      isOneToMany = ["people"];
      isOneToOne = ["created"];
      var dataColumn = await handleColumn2(column, isOneToMany, isOneToOne);
      var orConditions = []; // Pastikan orConditions selalu terdefinisi

      if (keyword) {
        orConditions = handleKeyword(["name"], keyword);
      }

      searchConditions = {
        AND: [...(orConditions.length ? [{ OR: orConditions }] : [])],
      };
      if (dataColumn) searchConditions.AND.push(dataColumn);

      result = await PositionModel.findMany({
        where: searchConditions,
        orderBy: order,
        include: {
          people: true,
          position_permissions: true,
        },
        skip: +skip,
        take: +limit,
      });

      total = await PositionModel.count({
        where: searchConditions,
      });

      break;

    case "departements":
      isOneToMany = ["people"];
      isOneToOne: ["created"];
      var dataColumn = await handleColumn2(column, isOneToMany, isOneToOne);
      var orConditions = []; // Pastikan orConditions selalu terdefinisi

      if (keyword) {
        orConditions = handleKeyword(["name"], keyword);
      }

      searchConditions = {
        AND: [...(orConditions.length ? [{ OR: orConditions }] : [])],
      };
      if (dataColumn) searchConditions.AND.push(dataColumn);

      result = await DepartementsModel.findMany({
        where: searchConditions,
        orderBy: order,
        include: {
          people: true,
        },
        skip: +skip,
        take: +limit,
      });

      total = await DepartementsModel.count({
        where: searchConditions,
      });

      break;
    // HUMAN CAPITAL END

    // MAINTENANCE
    case "inspections":
      isOneToMany = ["inspection_item"];
      isOneToOne = ["people"];
      var dataColumn = await handleColumn2(column, isOneToMany, isOneToOne);
      var orConditions = []; // Pastikan orConditions selalu terdefinisi

      if (keyword) {
        orConditions = handleKeyword(["inspection_name", "condition"], keyword);
      }

      searchConditions = {
        AND: [...(orConditions.length ? [{ OR: orConditions }] : [])],
      };
      if (dataColumn) searchConditions.AND.push(dataColumn);

      result = await InspectionModel.findMany({
        where: searchConditions,
        orderBy: order,
        include: {
          inspection_item: true,
        },
        skip: +skip,
        take: +limit,
      });

      total = await InspectionModel.count({
        where: searchConditions,
      });
      break;
    // MAINTENANCE END

    // SCM
    case "purchase_order":
      isOneToMany = ["purchase_order_item"];
      isOneToOne = ["people", "vendor", "address"];
      var dataColumn = await handleColumn2(column, isOneToMany, isOneToOne);
      var orConditions = []; // Pastikan orConditions selalu terdefinisi

      if (keyword) {
        orConditions = handleKeyword(["vendor_name"], keyword);
      }

      searchConditions = {
        AND: [...(orConditions.length ? [{ OR: orConditions }] : [])],
      };
      if (dataColumn) searchConditions.AND.push(dataColumn);

      result = await PurchaseOrder.findMany({
        where: searchConditions,
        orderBy: order,
        include: {
          address: true,
          purchase_order_item: true,
          vendor: true,
        },
        skip: +skip,
        take: +limit,
      });

      total = await PurchaseOrder.count({
        where: searchConditions,
      });
      break;

    case "purchase_request":
      isOneToMany = ["item_request"];
      isOneToOne = ["people"];
      var dataColumn = await handleColumn2(column, isOneToMany, isOneToOne);
      var orConditions = []; // Pastikan orConditions selalu terdefinisi

      if (keyword) {
        orConditions = handleKeyword(["description", "item_request.some.catalogue_name"], keyword);
      }

      searchConditions = {
        AND: [...(orConditions.length ? [{ OR: orConditions }] : [])],
      };
      if (dataColumn) searchConditions.AND.push(dataColumn);

      result = await PurchaseRequestModel.findMany({
        where: searchConditions,
        orderBy: order,
        include: {
          item_request: true,
        },
        skip: +skip,
        take: +limit,
      });

      total = await PurchaseRequestModel.count({
        where: searchConditions,
      });
      break;
    // SCM END

    // SALES
    case "pricelist":
      isOneToMany = ["invoice_item", "pricelist_item"];
      isOneToOne = ["people", "contacts", "location"];
      var dataColumn = await handleColumn2(column, isOneToMany, isOneToOne);
      var orConditions = []; // Pastikan orConditions selalu terdefinisi

      if (keyword) {
        orConditions = await handleKeyword(
          [
            "contact_name",
            "location.name",
            "pricelist_item.some.inventories.sn",
            "pricelist_item.some.inventories.unit_name",
            // "pricelist_item.some.inventories.catalogue.name",
            // "pricelist_item.some.inventories.catalogue.brand.name",
          ],
          keyword,
        );
      }

      searchConditions = {
        AND: [...(orConditions.length ? [{ OR: orConditions }] : [])],
      };
      if (dataColumn) searchConditions.AND.push(dataColumn);

      result = await PricelistModel.findMany({
        where: searchConditions,

        orderBy: order,
        include: {
          location: true,
          contacts: true,
          invoice_item: true,
          pricelist_item: {
            include: {
              inventories: {
                include: {
                  catalogue: true,
                },
              },
            },
          },
        },
        skip: +skip,
        take: +limit,
      });

      total = await PricelistModel.count({
        where: searchConditions,
      });
      break;
    // SALES END
    default:
      return false;
  }

  return { total, result };
};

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

  let searchConditions = {
    AND: [...(orConditions.length ? [{ OR: orConditions }] : [])],
  };
  if (dataColumn) searchConditions.AND.push(dataColumn);

  if (filter) {
    const newFilter = HandleFilter(filter);
    searchConditions.AND.push(newFilter);
  }

  if (table === "inventories") {
    searchConditions = {
      ...searchConditions,
      is_deleted: false,
    };
  }

  const result = await config.model.findMany({
    where: searchConditions,
    orderBy: order,
    include: config.includes,
    skip: +skip,
    take: +limit,
  });

  const total = await config.model.count({ where: searchConditions });

  return {
    result,
    total,
    total_page: Math.ceil(total / +limit), // Gunakan total data
  };
};
