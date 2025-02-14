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

function handleColumn(column) {
  if (!Array.isArray(column) || column.length === 0) return [];

  const firstItem = column[0]; // Ambil objek pertama dalam array
  let transformedArray = [];

  for (const key in firstItem) {
    if (Array.isArray(firstItem[key]) && firstItem[key].length > 0) {
      const values = firstItem[key];

      // Cek apakah semua nilai adalah boolean (true/false)
      const isBooleanArray = values.every((v) => v === true || v === false);

      if (isBooleanArray) {
        transformedArray.push({
          OR: values.map((value) => ({ [key]: { equals: value } })),
        });
      } else if (values.includes("null")) {
        // Jika ada "null", tambahkan kondisi OR untuk Prisma
        transformedArray.push({
          OR: [
            { [key]: { in: values.filter((v) => v !== "null") } }, // Filter tanpa "null"
            { [key]: null },
          ],
        });
      } else {
        transformedArray.push({ [key]: { in: values } });
      }
    }
  }

  return transformedArray;
}

function buildOrConditions(fields, keyword) {
  return fields.flatMap((field) => {
    const keys = field.split(".");

    // Deteksi apakah ada "some" dalam path
    const someIndex = keys.indexOf("some");
    const isOneToMany = someIndex !== -1;

    // Bangun struktur query berdasarkan apakah field termasuk one-to-many atau bukan
    const conditionContains = isOneToMany
      ? { [keys[someIndex - 1]]: { some: { [keys[someIndex + 1]]: { contains: keyword } } } }
      : keys.length > 1
      ? { [keys[0]]: { [keys[1]]: { contains: keyword } } }
      : { [field]: { contains: keyword } };

    // const conditionNull = isOneToMany
    //   ? { [keys[someIndex - 1]]: { some: { [keys[someIndex + 1]]: null } } }
    //   : keys.length > 1
    //   ? { [keys[0]]: { [keys[1]]: null } }
    //   : { [field]: null };

    return [conditionContains];
  });
}

export const search = async (table, keyword = "", column = null, sort, skip, limit) => {
  let order = sort ? { [sort.column]: sort.order?.toLowerCase() ?? "desc" } : {};
  let result, total, searchConditions, cekSpesifik;

  switch (table) {
    case "catalogues":
      var dataColumn = await handleColumn(column);

      var orConditions = []; // Pastikan orConditions selalu terdefinisi

      if (keyword) {
        orConditions = buildOrConditions(["name", "unique_code", "brand.name"], keyword);
      }

      searchConditions = {
        AND: [...dataColumn, ...(orConditions.length ? [{ OR: orConditions }] : [])],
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

      total = await CataloguesModel.count({ where: searchConditions });
      break;

    case "contacts":
      var dataColumn = await handleColumn(column, "some");
      var orConditions = []; // Pastikan orConditions selalu terdefinisi

      if (keyword) {
        orConditions = buildOrConditions(["name", "email", "phone", "website", "title", "tags"], keyword);
      }

      searchConditions = {
        AND: [...dataColumn, ...(orConditions.length ? [{ OR: orConditions }] : [])],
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

      var orConditions = []; // Pastikan orConditions selalu terdefinisi

      if (keyword) {
        orConditions = buildOrConditions(
          ["unique_code", "unit_name", "unit.name", "catalogue.name", "location.name"],
          keyword
        );
      }

      searchConditions = {
        AND: [...dataColumn, ...(orConditions.length ? [{ OR: orConditions }] : [])],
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
      var orConditions = []; // Pastikan orConditions selalu terdefinisi

      if (keyword) {
        orConditions = buildOrConditions(["description", "item_request.some.catalogue_name", "location.name"], keyword);
      }

      searchConditions = {
        AND: [...dataColumn, ...(orConditions.length ? [{ OR: orConditions }] : [])],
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
      var orConditions = []; // Pastikan orConditions selalu terdefinisi

      if (keyword) {
        orConditions = buildOrConditions(["from_name", "to_name", "address.address_name"], keyword);
      }

      searchConditions = {
        AND: [...dataColumn, ...(orConditions.length ? [{ OR: orConditions }] : [])],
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
      var orConditions = []; // Pastikan orConditions selalu terdefinisi

      if (keyword) {
        orConditions = buildOrConditions(
          [
            "quantity",
            "inventory_movement.from_name",
            "inventory_movement.to_name",
            "inventory_movement.address.some.address_name",
          ],
          keyword
        );
      }

      searchConditions = {
        AND: [...dataColumn, ...(orConditions.length ? [{ OR: orConditions }] : [])],
      };

      result = await InventoriyMovementItemModel.findMany({
        where: searchConditions,
        orderBy: order,
        include: {
          inventory_movement: true,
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
      var orConditions = []; // Pastikan orConditions selalu terdefinisi

      if (keyword) {
        orConditions = buildOrConditions(
          ["name", "email", "phone", "position.name", "address.some.address_name", "departement.name"],
          keyword
        );
      }

      searchConditions = {
        AND: [...dataColumn, ...(orConditions.length ? [{ OR: orConditions }] : [])],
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
      var orConditions = []; // Pastikan orConditions selalu terdefinisi

      if (keyword) {
        orConditions = buildOrConditions(["name"], keyword);
      }

      searchConditions = {
        AND: [...dataColumn, ...(orConditions.length ? [{ OR: orConditions }] : [])],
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
      var orConditions = []; // Pastikan orConditions selalu terdefinisi

      if (keyword) {
        orConditions = buildOrConditions(["name"], keyword);
      }

      searchConditions = {
        AND: [...dataColumn, ...(orConditions.length ? [{ OR: orConditions }] : [])],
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
      var orConditions = []; // Pastikan orConditions selalu terdefinisi

      if (keyword) {
        orConditions = buildOrConditions(
          ["name", "inventories.some.unit_name", "item_request.some.catalogue_name"],
          keyword
        );
      }

      searchConditions = {
        AND: [...dataColumn, ...(orConditions.length ? [{ OR: orConditions }] : [])],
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
