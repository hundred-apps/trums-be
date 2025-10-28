import TableConfig from "../config/TableConfig";
import PriceTagModel from "../models/PricetagModel";
import PurchaseOrder from "../models/PurchaseOrderModel";
import CanvassingModel from "../models/scm/CanvassingModel";
import { CanvassingRelation } from "./HelperCanvassing";
import { HelperGetFiles } from "./HelperFiles";
import { CountStokItemRequest } from "./HelperItemRequest";
import { HelperRelationGetTrails } from "./HelperItemRequestTrail";
import { PricetagRelation } from "./HelperPricetag";
import { PurchaseOrderRelation } from "./HelperPurchaseOrder";

const configCanvassing = TableConfig["canvassing"];
const configPricetag = TableConfig["pricetag"];
const configPo = TableConfig["purchase_order"];

export const RelationInquiries = async (existingData) => {
  if (existingData.item_request && existingData.item_request.length > 0) {
    for (const item of existingData.item_request) {
      for (const element of item.item_request_trail) {
        await HelperRelationGetTrails(element);
      }
    }
  }

  const findFiles = await HelperGetFiles("inquiries", existingData.unique_id);
  existingData.files = findFiles;

  await GetCanvassingInquiries(existingData);

  if (existingData.item_request.length > 0) {
    for (const value of existingData.item_request) {
      await CountStokItemRequest(value);
    }
  }
};

export const GetCanvassingInquiries = async (existingData) => {
  existingData.canvassing = null;
  existingData.pricetag = [];
  existingData.purchase_order = [];

  const findCanvassing = await CanvassingModel.findFirst({
    where: { source_document: existingData.unique_code },
    include: configCanvassing.includes,
  });

  if (findCanvassing) {
    await CanvassingRelation(findCanvassing);
    existingData.canvassing = findCanvassing;

    const findPricetag = await PriceTagModel.findMany({
      where: { reference: "canvassing", reference_id: findCanvassing.unique_id },
      include: configPricetag.includes,
    });

    if (findPricetag.length > 0) {
      for (const element of findPricetag) {
        await PricetagRelation(element);
        existingData.pricetag.push(element);

        if (element.to_id === null) continue;

        const findPurchaseOrder = await PurchaseOrder.findMany({
          where: { vendor_id: element.to_id },
          include: configPo.includes,
        });

        if (findPurchaseOrder.length > 0) {
          for (const value of findPurchaseOrder) {
            await PurchaseOrderRelation(value);

            existingData.purchase_order.push(value);
          }
        }
      }
    }
  }
};
