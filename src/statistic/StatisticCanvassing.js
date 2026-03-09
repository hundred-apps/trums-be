import InquiriesModel from "../models/inventory_management/InquiriesModel";
import CanvassingModel from "../models/scm/CanvassingModel";

export const StatisticCanvassing = async (where, data) => {
  if (data.type) {
    if (data.type !== "internal" && data.type !== "sales_inquiry") {
      throw new Error("type harus internal atau sales_inquiry");
    }

    where.type = data.type;
  }

  // ambil semua unique_code dari inquiries
  const inquiries = await InquiriesModel.findMany({
    select: {
      unique_code: true,
    },
    where,
  });

  const inquiryCodes = inquiries.map((i) => i.unique_code);

  const grouped = await CanvassingModel.groupBy({
    by: ["status"],
    where: {
      // ...where,
      source_document: {
        in: inquiryCodes,
      },
    },
    _count: {
      _all: true,
    },
  });

  const result = {
    total_canvassing: 0,
    total_waiting_approve: 0,
    total_done: 0,
  };

  grouped.forEach(({ status, _count }) => {
    if (status !== "draft") result.total_canvassing += _count._all;
    if (status === "pending_approval") result.total_waiting_approve = _count._all;
    if (status === "done") result.total_done = _count._all;
  });

  return result;
};
