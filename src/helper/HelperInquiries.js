import TableConfig from "../config/TableConfig";
import InquiriesModel from "../models/inventory_management/InquiriesModel";
import ItemRequestModel from "../models/ItemRequestModel";
import ItemRequestTrailModel from "../models/ItemRequestTrailModel";
import PriceTagModel from "../models/PricetagModel";
import PurchaseOrder from "../models/PurchaseOrderModel";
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
  if (existingData.item_request && existingData.item_request.length > 0) {
    for (const item of existingData.item_request) {
      const findFiles = await HelperGetFiles("item_request", item.unique_id);
      item.files = findFiles;

      if (item.catalogue) {
        const findFiles = await HelperGetFiles("catalogues", item.catalogue.unique_id);
        item.catalogue.files = findFiles;
      }

      for (const element of item.item_request_trail) {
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
            item.item_request_trail.push(findTrail);
          }
        }
      }

      // urutkan created_at terbaru ke terlama
      item.item_request_trail.sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
    }
  }

  const findFiles = await HelperGetFiles("inquiries", existingData.unique_id);
  existingData.files = findFiles;

  await GetCanvassingInquiries(existingData, reference);

  if (existingData.item_request && existingData.item_request.length > 0) {
    for (const value of existingData.item_request) {
      await CountStokItemRequest(value);
    }
  }

  // await StatusInquiries(existingData);
};

export const GetCanvassingInquiries = async (existingData, reference) => {
  const findCanvassing = await CanvassingModel.findFirst({
    where: { source_document: existingData.unique_code },
    include: configCanvassing.includes,
  });

  if (findCanvassing && reference?.canvassing) {
    existingData.canvassing = null;
    existingData.pricetag = [];
    existingData.purchase_order = [];

    await CanvassingRelation(findCanvassing);
    existingData.canvassing = findCanvassing;

    const findPricetag = await PriceTagModel.findMany({
      where: { reference: "canvassing", reference_id: findCanvassing.unique_id },
      include: configPricetag.includes,
    });

    if (findPricetag && findPricetag.length > 0) {
      for (const element of findPricetag) {
        await PricetagRelation(element);
        existingData.pricetag.push(element);

        if (element.to_id === null) continue;

        const findPurchaseOrder = await PurchaseOrder.findMany({
          where: { vendor_id: element.to_id },
          include: configPo.includes,
        });

        if (findPurchaseOrder && findPurchaseOrder.length > 0) {
          for (const value of findPurchaseOrder) {
            await PurchaseOrderRelation(value);

            existingData.purchase_order.push(value);
          }
        }
      }
    }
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
  const findCavs = await CanvassingModel.findFirst({
    where: {
      source_document: existingData.unique_code,
    },
  });

  let finalStatus = null;

  if (findCavs) {
    // Cek PENAWARAN (Prioritas 3)
    const findPricetag = await PriceTagModel.findFirst({
      where: {
        reference: "canvassing",
        reference_id: findCavs.unique_id,
      },
    });

    if (findPricetag) {
      finalStatus = "penawaran"; // PENAWARAN
    }
    // Cek RAB (Prioritas 2)
    else if (findCavs.status === "rab" || findCavs.status === "pending_approval") {
      finalStatus = "rab"; // RAB
    }
    // CANVASSING BIASA (Prioritas 1)
    else {
      finalStatus = "canvassing"; // CANVASSING
    }
  }

  existingData.status = finalStatus ?? existingData.status;
};
