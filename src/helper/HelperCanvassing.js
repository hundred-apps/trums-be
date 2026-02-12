import InquiriesModel from "../models/inventory_management/InquiriesModel";
import PaymentTermsModel from "../models/PaymentTerms";
import { HelperGetFiles } from "./HelperFiles";
import { GetPaymentTerms } from "./HelperPaymentTerms";
import { HelperGetTransactionRef } from "./HelperRefrenceTransaction";

export const CanvassingRelation = async (existingData) => {
  await GetInquirySource(existingData);

  await GetPaymentTerms(existingData, "rab");

  if (existingData.canvassing_item && existingData.canvassing_item.length > 0) {
    for (const element of existingData.canvassing_item) {
      const findFiles = await HelperGetFiles("canvassing_item", element.unique_id);
      element.files = findFiles;

      if (element.canvassing_vendor && element.canvassing_vendor.length > 0) {
        for (const vendor of element.canvassing_vendor) {
          const findVendorFiles = await HelperGetFiles("canvassing_vendor", vendor.unique_id);
          vendor.files = findVendorFiles;
        }
      }
    }
  }

  const findFiles = await HelperGetFiles("canvassing", existingData.unique_id);
  existingData.files = findFiles;

  await HelperGetTransactionRef("canvassing", existingData);
};

export const GetInquirySource = async (data) => {
  data.source = null;
  if (data.source_document) {
    const findInquiry = await InquiriesModel.findFirst({
      where: {
        unique_code: data.source_document,
      },
      include: {
        request_to: true,
        request_by: true,
        address: true,
        item_request: true,
      },
    });

    if (findInquiry) data.source = findInquiry;
  }

  return data;
};
