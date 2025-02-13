import CataloguesModel from "../models/CataloguesModel";
import ContactModel from "../models/ContactModel";
import DepartementsModel from "../models/DepartementsModel";
import InquiriesModel from "../models/inventory_management/InquiriesModel";
import InventoriesModel from "../models/inventory_management/InventoriesModel";
import InventoriyMovementModel from "../models/inventory_management/InventoriesMovementModel";
import InventoriyMovementItemModel from "../models/inventory_management/InventoryMovementItemModel";
import InspectionModel from "../models/maintenances/InspectionModel";
import PeopleModel from "../models/PeopleModel";
import PositionModel from "../models/PositionModel";
import PurchaseOrder from "../models/PurchaseOrderModel";
import UnitsModel from "../models/UnitsModel";
import { ServicesPeople } from "../services/human_capital/People";
import { ServicesInquiries } from "../services/inventory_management/Inquiries";

export const handleColumn = async (column, matchType = "contains") => {
  if (!Array.isArray(column) || column.length === 0) {
    return {};
  }

  const dataColumn = {
    AND: column
      .flatMap((item) =>
        Object.entries(item).map(([key, value]) => {
          if (value === null) {
            return { [key]: value };
          }

          if (Array.isArray(value) && value.length > 0) {
            // Jika value berupa array object seperti [{ unique_id: "..." }]
            if (typeof value[0] === "object" && value[0] !== null) {
              const fieldKey = Object.keys(value[0])[0]; // Ambil key pertama
              const fieldValues = value.map((subItem) => subItem[fieldKey]); // Ambil semua nilai

              return {
                [key]: {
                  some:
                    matchType === "some" ? { [fieldKey]: { contains: fieldValues[0] } } : { contains: fieldValues[0] },
                },
              };
            }

            // Jika value berupa array string seperti ["place"]
            return {
              [key]: {
                in: value,
              },
            };
          }

          return null; // Abaikan jika value tidak valid
        })
      )
      .filter(Boolean), // Hapus nilai null
  };

  return dataColumn;
};

export const search = async (table, keyword = "", column = null, sort, skip, limit) => {
  let order = sort ? { [sort.column]: sort.order?.toLowerCase() ?? "desc" } : {};
  let result, total, searchConditions, cekSpesifik;

  switch (table) {
    case "catalogues":
      var dataColumn = await handleColumn(column, "some");

      searchConditions = {
        ...dataColumn,
        OR: [
          { name: { contains: keyword } },
          { unique_code: { contains: keyword } },
          { brand: { name: { contains: keyword } } },
        ],
      };

      console.log(JSON.stringify(searchConditions, null, 2));

      // TODO:: Asli
      result = await CataloguesModel.findMany({
        where: searchConditions,
        orderBy: order,
        include: {
          brand: true,
          bill_item: true,
          order_item: true,
          purchase_order_item: true,
          tax_item: true,
          inventories_catalogue: true,
          inventories_location: true,
          invoice_item: true,
          item_request: true,
          offer_item_vendor: true,
          file_catalogues: true,
        },
        skip: +skip,
        take: +limit,
      });

      total = await CataloguesModel.count({ where: searchConditions });
      break;

    case "contacts":
      var dataColumn = await handleColumn(column, "some");

      searchConditions = {
        ...dataColumn,
        OR: [
          {
            name: {
              contains: keyword,
            },
          },
          {
            email: {
              contains: keyword,
            },
          },
          {
            phone: {
              contains: keyword,
            },
          },
          {
            website: {
              contains: keyword,
            },
          },
          {
            title: {
              contains: keyword,
            },
          },
          {
            tags: {
              contains: keyword,
            },
          },
        ],
      };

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

    // INVENTORIES MANAGEMENT
    case "inventories":
      var dataColumn = await handleColumn(column);

      searchConditions = {
        ...dataColumn,
        OR: [
          { unique_code: { contains: keyword } },
          { unit_name: { contains: keyword } },
          { unit: { name: { contains: keyword } } },
          { catalogue: { name: { contains: keyword } } },
          { location: { name: { contains: keyword } } },
        ],
      };

      result = await InventoriesModel.findMany({
        where: searchConditions,
        orderBy: order,
        include: {
          catalogue: true,
          unit: true,
          location: true,
        },
        skip: +skip,
        take: +limit,
      });

      total = await InventoriesModel.count({
        where: searchConditions,
      });

      break;

    case "inquiries":
      var dataColumn = await handleColumn(column);

      searchConditions = {
        ...dataColumn,
        OR: [
          { description: { contains: keyword } },
          {
            item_request: {
              some: {
                catalogue_name: {
                  contains: keyword,
                },
              },
            },
          },
        ],
      };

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
      var dataColumn = await handleColumn(column);

      searchConditions = {
        ...dataColumn,
        OR: [
          {
            from_name: {
              contains: keyword,
            },
          },

          {
            to_name: {
              contains: keyword,
            },
          },

          {
            address: {
              address_name: {
                contains: keyword,
              },
            },
          },
        ],
      };

      result = await InventoriyMovementModel.findMany({
        where: searchConditions,
        orderBy: order,
        include: {
          address: true,
          delivery: true,
          inventory_movement_item: true,
        },
        skip: +skip,
        take: +limit,
      });

      total = await InventoriyMovementModel.count({
        where: searchConditions,
      });

      break;

    case "inventory_movement_item":
      var dataColumn = await handleColumn(column);

      searchConditions = {
        ...dataColumn,
        OR: [
          {
            from_name: {
              contains: keyword,
            },
          },

          {
            to_name: {
              contains: keyword,
            },
          },

          {
            address: {
              address_name: {
                contains: keyword,
              },
            },
          },
        ],
      };

      result = await InventoriyMovementItemModel.findMany({
        where: {
          OR: [
            {
              inventory_movement: {
                OR: [
                  {
                    from_name: {
                      contains: keyword,
                    },
                  },

                  {
                    to_name: {
                      contains: keyword,
                    },
                  },

                  {
                    address: {
                      address_name: {
                        contains: keyword,
                      },
                    },
                  },
                ],
              },
            },
          ],
        },
        orderBy: order,
        include: {
          inventory_movement_item: true,
          address: true,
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
      var dataColumn = await handleColumn(column);

      searchConditions = {
        ...dataColumn,
        OR: [{ name: { contains: keyword } }, { email: { contains: keyword } }, { phone: { contains: keyword } }],
      };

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
      var dataColumn = await handleColumn(column);

      searchConditions = {
        ...dataColumn,
        OR: [{ name: { contains: keyword } }],
      };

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
      var dataColumn = await handleColumn(column);

      searchConditions = {
        ...dataColumn,
        OR: [{ name: { contains: keyword } }],
      };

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

    case "units":
      var dataColumn = await handleColumn(column);

      searchConditions = {
        ...dataColumn,
        OR: [{ name: { contains: keyword } }],
      };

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
    default:
      return false;
  }

  return { total, result };
};
