import InquiriesModel from "../models/inventory_management/InquiriesModel";
import { HelperGetFiles } from "./HelperFiles";
import { HelperGetTransactionRef } from "./HelperRefrenceTransaction";

export const CanvassingRelation = async (existingData) => {
  await GetInquirySource(existingData);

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
        request_by: true,
        address: true,
        item_request: true,
      },
    });

    if (findInquiry) data.source = findInquiry;
  }

  return data;
};
