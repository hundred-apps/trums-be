import PurchaseOrder from "../models/PurchaseOrderModel";

export const StatisticPurchaseOrder = async (data) => {
  if (!data.type) {
    data.type = "po";
  }

  if (data.type !== "po" && data.type !== "so") {
    throw new Error("type harus po atau so");
  }

  const baseWhere = {
    type: data.type,
    created_at: {
      gte: data.start_date,
      lte: data.end_date,
    },
  };

  const [groupedStatus, groupedVendor] = await Promise.all([
    // Group berdasarkan status
    PurchaseOrder.groupBy({
      by: ["status"],
      where: baseWhere,
      _count: { _all: true },
      _sum: { total_price: true },
    }),

    // Group berdasarkan vendor_id (unik & tidak null)
    PurchaseOrder.groupBy({
      by: ["vendor_id"],
      where: {
        ...baseWhere,
        vendor_id: { not: null },
      },
    }),
  ]);

  let result = {
    total_purchase_order: 0,
    total_nominal: 0,
  };

  if (data.type === "po") {
    result.total_pending_approve = 0;
    result.total_approve = 0;
    result.total_vendor = groupedVendor.length;
  }

  groupedStatus.forEach(({ status, _count, _sum }) => {
    const count = _count._all;
    const nominal = _sum.total_price || 0;

    result.total_purchase_order += count;
    result.total_nominal += nominal;

    if (data.type === "po") {
      if (status === "approve") result.total_approve = count;
      if (status === "waiting") result.total_pending_approve = count;
    }
  });

  return result;
};
