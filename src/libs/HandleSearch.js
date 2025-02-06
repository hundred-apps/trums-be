import CataloguesModel from "../models/CataloguesModel";
import ContactModel from "../models/ContactModel";
import InquiriesModel from "../models/inventory_management/InquiriesModel";
import InventoriesModel from "../models/inventory_management/InventoriesModel";
import InspectionModel from "../models/maintenances/InspectionModel";
import PurchaseOrder from "../models/PurchaseOrderModel";
import UnitsModel from "../models/UnitsModel";

export const handleColumn = async (column, matchType = "contains") => {
  if (!Array.isArray(column) || column.length === 0) {
    return {};
  }

  const dataColumn = {
    AND: column
      .flatMap((item) =>
        Object.entries(item).map(([key, value]) => {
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
  const dataColumn = await handleColumn(column, "some");

  switch (table) {
    case "catalogues":
      searchConditions = {
        ...dataColumn,
        OR: [
          { name: { contains: keyword } },
          { unique_code: { contains: keyword } },
          { brand: { name: { contains: keyword } } },
        ],
      };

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

      var query = await CataloguesModel;

      var where = column != null ? { where: column } : {};

      // result = await CataloguesModel.findMany({
      //   ...where,
      //   // where: {
      //   //   inventories_location: {
      //   //     some: {
      //   //       location_id: "c0ff946135a1bde6ed3377cbb0dd2fec",
      //   //     },
      //   //   },
      //   // },
      //   orderBy: order,
      //   include: {
      //     brand: true,
      //     bill_item: true,
      //     order_item: true,
      //     purchase_order_item: true,
      //     tax_item: true,
      //     inventories_catalogue: true,
      //     inventories_location: true,
      //     invoice_item: true,
      //     item_request: true,
      //     offer_item_vendor: true,
      //     file_catalogues: true,
      //   },
      //   skip: +skip,
      //   take: +limit,
      // });

      total = await CataloguesModel.count({ where: searchConditions });
      break;

    case "contacts":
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

      console.log(JSON.stringify(searchConditions, null, 2));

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

      cekSpesifik = await handleColumn(column);
      searchConditions = { ...searchConditions, ...cekSpesifik };

      result = await InquiriesModel.findMany({
        where: {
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
        },
        orderBy: order,
        include: {
          item_request: true,
        },
        skip: +skip,
        take: +limit,
      });

      total = await InquiriesModel.count({
        where: {
          OR: [
            { description: { contains: keyword } },
            {
              item_request: {
                every: {
                  catalogue_name: {
                    contains: keyword,
                  },
                },
              },
            },
          ],
        },
      });

      break;
    // INVENTORIES MANAGEMENT END

    case "units":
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
