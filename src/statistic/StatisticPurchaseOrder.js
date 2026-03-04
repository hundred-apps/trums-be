import PurchaseOrder from "../models/PurchaseOrderModel";

export const StatisticPurchaseOrder = async (data) => {
  if (!data.type) {
    throw new Error("Purchase order wajib pakai type");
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
    total: 0,
    total_nominal: 0,
    total_approve: 0,
    total_pending_approve: 0,
    total_vendor: groupedVendor.length, // DISTINCT vendor_id
  };

  groupedStatus.forEach(({ status, _count, _sum }) => {
    const count = _count._all;
    const nominal = _sum.total_price || 0;

    result.total += count;
    result.total_nominal += nominal;

    if (status === "approve") result.total_approve = count;
    if (status === "waiting") result.total_pending_approve = count;
  });

  return result;
};
