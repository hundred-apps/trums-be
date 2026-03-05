import PurchaseRequestModel from "../models/scm/PurchaseRequestModel";

export const StatisticPurchaseRequest = async (whereClause) => {
  const grouped = await PurchaseRequestModel.groupBy({
    by: ["status"],
    where: whereClause, // tetap pakai filter global kamu
    _count: {
      _all: true,
    },
  });

  let result = {
    total_purchase_request: 0,
    total_waiting_approve: 0,
    total_approve: 0,
    total_reject: 0,
  };

  grouped.forEach(({ status, _count }) => {
    result.total_purchase_request += _count._all;

    if (status === "waiting_approval") {
      result.total_waiting_approve = _count._all;
    }

    if (status === "approved") {
      result.total_approve = _count._all;
    }

    if (status === "rejected") {
      result.total_reject = _count._all;
    }
  });

  return result;
};
