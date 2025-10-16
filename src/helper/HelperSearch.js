import InquiriesModel from "../models/inventory_management/InquiriesModel";

export const attachInquirySource = async (table, dataColumn, data) => {
  if (
    table === "canvassing" &&
    Array.isArray(dataColumn) &&
    dataColumn.some((d) => d.source_document) &&
    Array.isArray(data) &&
    data.length > 0
  ) {
    // for (const { source_document } of dataColumn) {
    //   if (!source_document?.in?.length) continue;
    //   for (const value of source_document.in) {
    //     const inquiry = await InquiriesModel.findFirst({
    //       where: { unique_code: value, type: "sales_inquiry" },
    //       include: { request_by: true },
    //     });
    //     if (!inquiry) continue;
    //     for (const item of data) {
    //       item.source = null;
    //       if (item.source_document === value) {
    //         item.source = inquiry;
    //       }
    //     }
    //   }
    // }
  }

  return data;
};
