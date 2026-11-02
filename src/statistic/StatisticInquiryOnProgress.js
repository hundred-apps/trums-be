import { getInquiryCanvassingCoverage, getInquiryDetailsByIds } from "../helper/HelperInquiryStatistic";

export const StatisticInquiryOnProgress = async (data) => {
  const parsedOffset = Number.parseInt(data?.offset, 10);
  const parsedLimit = Number.parseInt(data?.limit, 10);

  const offset = Number.isNaN(parsedOffset) || parsedOffset < 1 ? 1 : parsedOffset;
  const limit = Number.isNaN(parsedLimit) || parsedLimit < 1 ? 10 : parsedLimit;

  const coverage = await getInquiryCanvassingCoverage(data);

  const onProgressInquiries = coverage
    .filter(
      (inquiry) =>
        inquiry.unique_id &&
        inquiry.canvassed_item > 0 &&
        inquiry.canvassing_status === "pending_approval_rab",
    )
    .sort((a, b) => (b.created_at || 0) - (a.created_at || 0));

  const total_inquiry = onProgressInquiries.length;
  const skip = (offset - 1) * limit;
  const pagedInquiries = onProgressInquiries.slice(skip, skip + limit);

  const details = await getInquiryDetailsByIds(pagedInquiries.map((inquiry) => inquiry.unique_id));
  const detailMap = new Map(details.map((detail) => [detail.unique_id, detail]));

  const inquiries = pagedInquiries.map((inquiry) => {
    const detail = detailMap.get(inquiry.unique_id);
    const canvassedCatalogueIds = new Set(inquiry.canvassed_catalogue_ids || []);

    return {
      ...(detail || { unique_id: inquiry.unique_id, unique_code: inquiry.unique_code }),
      canvassing_status: inquiry.canvassing_status,
      total_item: inquiry.total_item,
      canvassed_item: inquiry.canvassed_item,
      item_request: (detail?.item_request || []).map((item) => ({
        ...item,
        is_canvassed: canvassedCatalogueIds.has(item.catalogue_id),
      })),
    };
  });

  return {
    total_inquiry,
    inquiries,
    current_page: offset,
    total_page: Math.ceil(total_inquiry / limit),
    total_data: total_inquiry,
  };
};
