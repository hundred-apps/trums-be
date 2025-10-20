import InquiriesModel from "../models/inventory_management/InquiriesModel";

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
