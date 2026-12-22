import TableConfig from "../config/TableConfig";
import {
  calculateInquiryProgress,
  getCanvassingBySourceDocument,
  getReferenceForInquiry,
} from "../libs/ProgressInquiry";
import InquiriesModel from "../models/inventory_management/InquiriesModel";
import ItemRequestModel from "../models/ItemRequestModel";
import ItemRequestTrailModel from "../models/ItemRequestTrailModel";
import PriceTagModel from "../models/PricetagModel";
import PurchaseOrderItemModel from "../models/PurchaseOrderItemModel";
import PurchaseOrder from "../models/PurchaseOrderModel";
import CanvassingItemModel from "../models/scm/CanvassingItemModel";
import CanvassingModel from "../models/scm/CanvassingModel";
import { ServicesMaintenances } from "../services/maintenances_management/Maintenances";
import { CanvassingRelation } from "./HelperCanvassing";
import { HelperGetFiles } from "./HelperFiles";
import { CountStokItemRequest } from "./HelperItemRequest";
import { HelperRelationGetTrails } from "./HelperItemRequestTrail";
import { PricetagRelation } from "./HelperPricetag";
import { PurchaseOrderRelation } from "./HelperPurchaseOrder";

const configCanvassing = TableConfig["canvassing"];
const configPricetag = TableConfig["pricetag"];
const configPo = TableConfig["purchase_order"];

export const RelationInquiries = async (existingData, reference) => {
  if (existingData?.item_request && existingData?.item_request.length > 0) {
    for (const item of existingData?.item_request) {
      const findFiles = await HelperGetFiles("item_request", item.unique_id);
      item.files = findFiles;

      if (item?.catalogue) {
        const findFiles = await HelperGetFiles("catalogues", item.catalogue.unique_id);
        item.catalogue.files = findFiles;
      }

      if (item?.item_request_trail && item?.item_request_trail.length > 0) {
        for (const element of item?.item_request_trail) {
          await HelperRelationGetTrails(element);

          const InqPo = await ItemRequestModel.findFirst({
            where: {
              catalogue_id: item.catalogue_id,
              inquiry: {
                reference: "po",
                reference_id: element.reference_id,
              },
            },
          });

          if (InqPo) {
            const findTrail = await ItemRequestTrailModel.findFirst({
              where: {
                item_request_id: InqPo.unique_id,
              },
            });

            if (findTrail) {
              item?.item_request_trail.push(findTrail);
            }
          }
        }

        // urutkan created_at terbaru ke terlama
        item?.item_request_trail.sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
      }
    }
  }

  const findFiles = await HelperGetFiles("inquiries", existingData.unique_id);
  existingData.files = findFiles;

  await GetCanvassingInquiries(existingData, reference);

  if (existingData?.item_request && existingData?.item_request.length > 0) {
    for (const value of existingData?.item_request) {
      await CountStokItemRequest(value);
    }
  }

  if (existingData.item_request && existingData?.item_request.length > 0) {
    for (const element of existingData?.item_request) {
      element.vendor = [];

      // vendor
      if (existingData.reference === "so") {
        // 2 & 3. so item ambil dari include inquiry
        const findItem = await PurchaseOrderItemModel.findFirst({
          where: {
            AND: [
              {
                order_id: existingData.reference_id,
              },
              {
                catalogue_id: element.catalogue_id,
              },
            ],
          },
          include: {
            pricetag_item: true,
          },
        });

        if (findItem?.pricetag_item?.reference_id?.trim()) {
          // 4. cek pricetag_item dari include
          if (findItem.pricetag_item.reference === "canvassing_item") {
            // 5. cek canvassing_item
            const findCavItem = await CanvassingItemModel.findUnique({
              where: {
                unique_id: findItem.pricetag_item.reference_id,
              },
              include: {
                canvassing_vendor: {
                  include: {
                    vendor: true,
                  },
                },
              },
            });

            // 6. ambil yang ada canvassing_vendor lalu input ke item_request sebagai vendor nya
            if (findCavItem?.canvassing_vendor) {
              for (const vendor of findCavItem.canvassing_vendor) {
                if (vendor.status === "selected") {
                  element.vendor.push(vendor);
                }
              }
            }
          }
        }
      }
    }
  }

  // progress;
  const { canvassing, pricetag } = await getReferenceForInquiry(existingData);

  const {
    unique_id: _uid,
    unique_code: _uc,
    status: _s,
    ...progressFields
  } = calculateInquiryProgress(existingData, canvassing, pricetag);

  existingData.ref_code = progressFields.ref_code;
  existingData.ref_id = progressFields.ref_id;
  existingData.total_item = progressFields.total_item;
  existingData.completed_item = progressFields.completed_item;
  existingData.progress = progressFields.progress;

  await StatusInquiries(existingData);
};

export const GetCanvassingInquiries = async (existingData, reference) => {
  if (!reference?.canvassing) return;

  const canvassing = await CanvassingModel.findFirst({
    where: {
      source_document: existingData.unique_code,
    },
    include: configCanvassing.includes,
  });

  if (!canvassing) return;

  existingData.canvassing = null;
  existingData.pricetag = [];
  existingData.purchase_order = [];

  await CanvassingRelation(canvassing);
  existingData.canvassing = canvassing;

  const pricetags = await PriceTagModel.findMany({
    where: {
      reference: "canvassing",
      reference_id: canvassing.unique_id,
    },
    include: configPricetag.includes,
  });

  for (const pricetag of pricetags) {
    await PricetagRelation(pricetag);
    existingData.pricetag.push(pricetag);
  }

  if (pricetags.length === 0) return;

  const pricetagIds = [...new Set(pricetags.map((pricetag) => pricetag.unique_id))];

  const purchaseOrders = await PurchaseOrder.findMany({
    where: {
      purchase_order_item: {
        some: {
          pricetag_item: {
            is: {
              pricetag: {
                is: {
                  unique_id: {
                    in: pricetagIds,
                  },
                },
              },
            },
          },
        },
      },
    },
    include: configPo.includes,
  });

  for (const purchaseOrder of purchaseOrders) {
    await PurchaseOrderRelation(purchaseOrder);
    existingData.purchase_order.push(purchaseOrder);
  }
};

export const InquiriesGetRelation = async (existingData, reference) => {
  if (existingData.reference && existingData.reference_id) {
    // if (reference?.canvassing) {
    //   let maintenances = await new ServicesMaintenances({ unique_id: existingData.reference_id });
    //   let find = await maintenances.get();
    //   existingData.reference_data = find ? find : null;
    // }

    switch (existingData.reference) {
      case "maintenance": {
        const maintenances = new ServicesMaintenances({
          unique_id: existingData.reference_id,
        });
        const find = await maintenances.get();
        existingData.reference_data = find ?? null;
        break;
      }

      case "so":
      case "po": {
        const findPo = await PurchaseOrder.findUnique({
          where: {
            unique_id: existingData.reference_id,
            type: existingData.reference,
          },
        });
        existingData.reference_data = findPo ?? null;
        break;
      }

      default:
        existingData.reference_data = null;
        break;
    }

    // if (reference?.so) {
    //   let FindSo = await PurchaseOrder.findUnique({
    //     where: {
    //       unique_id: existingData.reference_id,
    //       type: "so",
    //     },
    //   });

    //   existingData.reference_data = FindSo ?? null;
    // }
  }

  return existingData;
};

export const StatusInquiries = async (existingData) => {
  existingData.so = null;
  existingData.rab = null;
  existingData.penawaran = null;

  const findCavs = await CanvassingModel.findFirst({
    where: {
      source_document: existingData.unique_code,
    },
  });

  let finalStatus = null;

  if (findCavs) {
    const cavsStatus = findCavs.status;
    const isRabLike = cavsStatus === "rab" || cavsStatus === "pending_approval" || cavsStatus === "done";

    // Cek PENAWARAN (Prioritas 3)
    const findPricetag = await PriceTagModel.findFirst({
      where: {
        reference: "canvassing",
        reference_id: findCavs.unique_id,
      },
      include: {
        pricetag_item: true,
      },
    });

    if (findPricetag) {
      finalStatus = "penawaran";
      existingData.penawaran = findPricetag;
      existingData.rab = isRabLike ? findCavs : null;

      if (findPricetag.pricetag_item.length > 0) {
        const itemIds = findPricetag.pricetag_item.map((item) => item.unique_id);

        const purchaseOrderItems = await PurchaseOrderItemModel.findMany({
          where: {
            pricetag_item_id: { in: itemIds },
          },
          include: {
            purchase_order: true,
          },
        });

        // ambil PO terakhir yang ketemu (samain behavior sama loop asli)
        for (const poItem of purchaseOrderItems) {
          if (poItem.purchase_order) {
            existingData.so = poItem.purchase_order;
          }
        }
      }
    } else if (isRabLike) {
      // Cek RAB (Prioritas 2)
      finalStatus = "rab";
      existingData.rab = findCavs;
    } else {
      // CANVASSING BIASA (Prioritas 1)
      finalStatus = "canvassing";
    }
  }

  existingData.status = finalStatus ?? existingData.status;
};
