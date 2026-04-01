import { isValidUnixTimestamp } from "../helper/HelperLaporan";
import { calcGrowth, calcStats } from "../helper/HelperStatistic";
import PurchaseOrder from "../models/PurchaseOrderModel";

export const StatisticPenjualan = async (where) => {
  // --- Hitung periode sebelumnya dari created_at ---
  const currentStart = where.date?.gte;
  const currentEnd = where.date?.lte;

  let wherePrev = { ...where };

  if (currentStart && currentEnd) {
    const duration = currentEnd - currentStart;

    wherePrev = {
      ...where,
      date: {
        gte: currentStart - duration,
        lte: currentStart - 1,
      },
    };
  }

  // --- Query dua periode sekaligus ---
  const [findPo, findPoPrev] = await Promise.all([
    PurchaseOrder.findMany({
      where,
      include: {
        purchase_order_item: {
          select: { order_id: true, total_price: true, quantity: true },
        },
      },
    }),
    PurchaseOrder.findMany({
      where: wherePrev,
      include: {
        purchase_order_item: {
          select: { order_id: true, total_price: true, quantity: true },
        },
      },
    }),
  ]);

  // --- Helper hitung agregat ---
  const [current, prev] = await Promise.all([calcStats(findPo), calcStats(findPoPrev)]);

  // --- Helper hitung growth ---
  const penjualanGrowth = calcGrowth(current.total_penjualan, prev.total_penjualan);
  const barangGrowth = calcGrowth(current.total_barang, prev.total_barang);
  const customerGrowth = calcGrowth(current.total_customer, prev.total_customer);

  return {
    total_penjualan: {
      total: current.total_penjualan,
      growth: penjualanGrowth.growth,
      percent: penjualanGrowth.percent,
    },
    total_customer: {
      total: current.total_customer,
      growth: customerGrowth.growth,
      percent: customerGrowth.percent,
    },
    total_barang: {
      total: current.total_barang,
      growth: barangGrowth.growth,
      percent: barangGrowth.percent,
    },
  };
};
