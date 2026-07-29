import InquiriesModel from "../models/inventory_management/InquiriesModel";
import InventoriyMovementItemModel from "../models/inventory_management/InventoryMovementItemModel";
import ItemRequestModel from "../models/ItemRequestModel";
import ItemRequestTrailModel from "../models/ItemRequestTrailModel";

export const getPurchaseOrderItemStatus = async (item) => {
  const poId = item.purchase_order.unique_id;
  const catalogueId = item.catalogue_id;

  // 1. Inquiry SO untuk PO ini -> kalau tidak ada sama sekali: Menunggu Permintaan
  const soInquiries = await InquiriesModel.findMany({
    where: { reference: "so", reference_id: poId },
    select: { unique_id: true },
  });

  if (soInquiries.length === 0) {
    item.status = "Menunggu Permintaan";
    return item;
  }

  const soInquiryIds = soInquiries.map((i) => i.unique_id);

  // 2. item_request yg match catalogue_id, sekaligus trail-nya
  const itemRequests = await ItemRequestModel.findMany({
    where: {
      inquiry_id: { in: soInquiryIds },
      catalogue_id: catalogueId,
    },
    include: { item_request_trail: true },
  });

  const allTrails = itemRequests.flatMap((ir) => ir.item_request_trail);

  // 3. Trail PR -> kalau kosong: Menunggu PR
  const irtPrList = allTrails.filter((t) => t.reference === "pr");
  if (irtPrList.length === 0) {
    item.status = "Menunggu PR";
    return item;
  }

  // 4. Trail PO -> kalau kosong: Menunggu PO
  const irtPoList = allTrails.filter((t) => t.reference === "po");
  if (irtPoList.length === 0) {
    item.status = "Menunggu PO";
    return item;
  }

  const poReferenceIds = irtPoList.map((t) => t.reference_id);

  // 5. Inquiry checkin (reference='po', type='internal') dari PO follow-up tsb
  const checkinInquiries = await InquiriesModel.findMany({
    where: {
      reference: "po",
      reference_id: { in: poReferenceIds },
      type: "internal",
    },
    select: { unique_id: true },
  });

  const checkinInquiryIds = checkinInquiries.map((i) => i.unique_id);

  const checkinItemRequests = checkinInquiryIds.length
    ? await ItemRequestModel.findMany({
        where: {
          inquiry_id: { in: checkinInquiryIds },
          catalogue_id: catalogueId,
        },
        include: {
          item_request_trail: { where: { reference: "movement_item" } },
        },
      })
    : [];

  const checkinTrails = checkinItemRequests.flatMap((ir) => ir.item_request_trail);
  const movementItemIds = checkinTrails.map((t) => t.reference_id);

  // 6. inventory_movement_item + movement induk (type = 'in' -> barang masuk dari vendor)
  const movementItemsIn = movementItemIds.length
    ? await InventoriyMovementItemModel.findMany({
        where: { unique_id: { in: movementItemIds } },
        include: { inventory_movement: true },
      })
    : [];

  const inMovements = movementItemsIn.filter((mi) => mi.inventory_movement?.type === "in");

  if (inMovements.length === 0) {
    item.status = "Menunggu Barang Diterima Dari Vendor";
    return item;
  }

  const maxStatusDone = inMovements.some((mi) => mi.inventory_movement.status === "done");
  const maxCheckinQty = Math.max(0, ...inMovements.map((mi) => mi.quantity ?? 0));
  const maxRequestQty = Math.max(0, ...checkinItemRequests.map((ir) => ir.request_qty ?? 0));

  if (maxStatusDone && maxCheckinQty < maxRequestQty) {
    item.status = "Menunggu Barang Diterima Semua";
    return item;
  }

  // 7. Delivery (barang keluar) dari item_request awal (yg match SO + catalogue)
  const itemRequestIds = itemRequests.map((ir) => ir.unique_id);

  const deliveryTrails = itemRequestIds.length
    ? await ItemRequestTrailModel.findMany({
        where: {
          item_request_id: { in: itemRequestIds },
          reference: "movement_item",
        },
      })
    : [];

  const deliveryMovementItemIds = deliveryTrails.map((t) => t.reference_id);

  const deliveryMovementItems = deliveryMovementItemIds.length
    ? await InventoriyMovementItemModel.findMany({
        where: { unique_id: { in: deliveryMovementItemIds } },
        include: { inventory_movement: true },
      })
    : [];

  const outMovements = deliveryMovementItems.filter((mi) => mi.inventory_movement?.type === "out");

  const qtyDelivery = outMovements.reduce((sum, mi) => sum + (mi.quantity ?? 0), 0);

  if (qtyDelivery === 0) {
    item.status = "Menunggu Pengiriman";
    return item;
  }

  if (qtyDelivery < maxCheckinQty) {
    item.status = "Menunggu Pengiriman Semua";
    return item;
  }

  const outStatusDone = outMovements.some((mi) => mi.inventory_movement?.status === "done");

  item.status = outStatusDone ? "Selesai" : "Dalam Pengiriman";

  return item;
};
