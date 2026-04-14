import InventoriesModel from "../models/inventory_management/InventoriesModel";
import CanvassingModel from "../models/scm/CanvassingModel";
import CanvassingVendorModel from "../models/scm/CanvassingVendorModel";

export const CountStokItemRequest = async (existingData) => {
  existingData.stok = 0;

  if (existingData.catalogue_id) {
    const findInventory = await InventoriesModel.findMany({
      where: {
        catalogue_id: existingData.catalogue_id,
      },
      select: {
        quantity: true,
      },
    });
    existingData.stok = findInventory.reduce((acc, curr) => acc + curr.quantity, 0);
  }
};

export const TotalCanvassingVendor = async (existingData, detail = false) => {
  existingData.total_canvassing_vendor = 0;
  if (detail) existingData.data_canvassing_vendor = [];

  if (!existingData.inquiry) return existingData;

  const canvassing = await CanvassingModel.findMany({
    where: {
      source_document: existingData.inquiry?.unique_code,
    },
    include: {
      canvassing_item: true,
    },
  });

  if (!canvassing.length) return existingData;

  // 🔹 kumpulin semua cavItem yang sesuai catalogue_id
  const matchedItems = [];

  for (const cavs of canvassing) {
    for (const cavItem of cavs.canvassing_item) {
      if (cavItem.catalogue_id === existingData.catalogue_id) {
        matchedItems.push(cavItem);
      }
    }
  }

  if (!matchedItems.length) return existingData;

  const itemIds = matchedItems.map((item) => item.unique_id);

  // 🔹 ambil semua vendor sekaligus (biar ga N+1 query)
  const vendors = await CanvassingVendorModel.findMany({
    where: {
      canvassing_item_id: {
        in: itemIds,
      },
    },
    include: {
      vendor: {
        select: {
          unique_id: true,
          name: true,
        },
      },
      catalogue: {
        select: {
          unique_id: true,
          name: true,
        },
      },
    },
  });

  const resultVendors = vendors.map((vendor) => ({
    unique_id: vendor.unique_id,
    quantity: vendor.quantity,
    unit_id: vendor.unit_id,
    unit_name: vendor.unit_name,
    unit_price: vendor.unit_price,
    unit_version: vendor.unit_version,
    total_price: vendor.total_price,
    total_selling_price: vendor.total_selling_price,
    selling_price: vendor.selling_price,
    is_warranty: vendor.is_warranty,
    warranty: vendor.warranty,
    warranty_unit: vendor.warranty_unit,
    discount: vendor.discount,
    discount_unit: vendor.discount_unit,
    delivery_time: vendor.delivery_time,
    delivery_unit_time: vendor.delivery_unit_time,
    delivery_cost: vendor.delivery_cost,
    sourcing_document: vendor.sourcing_document,
    addtional_information: vendor.addtional_information,
    status: vendor.status,
    profit: vendor.profit,
    profit_unit: vendor.profit_unit,
    fee: vendor.fee,
    fee_unit: vendor.fee_unit,
    ongkir: vendor.ongkir,
    ongkir_unit: vendor.ongkir_unit,
    type_item: vendor.type_item,
    equivalent_id: vendor.equivalent_id,
    created_at: vendor.created_at,
    created_by: vendor.created_by,
    updated_at: vendor.updated_at,
    vendor: vendor.vendor,
    catalogue: vendor.catalogue,
  }));

  // 🔹 set data + total
  existingData.total_canvassing_vendor = vendors.length;
  if (detail) existingData.data_canvassing_vendor = resultVendors;

  return existingData;
};

export const sortDataCanvassingVendor = (data, sort) => {
  const { column, order } = sort;

  return data.sort((a, b) => {
    let valA = a[column];
    let valB = b[column];

    // Handle null biar aman
    if (valA == null) return 1;
    if (valB == null) return -1;

    // Kalau string → pakai localeCompare
    if (typeof valA === "string" && typeof valB === "string") {
      return order === "asc" ? valA.localeCompare(valB) : valB.localeCompare(valA);
    }

    // Default number
    return order === "asc" ? valA - valB : valB - valA;
  });
};
