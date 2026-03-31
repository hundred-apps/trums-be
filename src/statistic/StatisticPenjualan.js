import { isValidUnixTimestamp } from "../helper/HelperLaporan";
import PurchaseOrder from "../models/PurchaseOrderModel";

export const StatisticPenjualan = async (where) => {
  const findPo = await PurchaseOrder.findMany({
    where,
    include: {
      purchase_order_item: {
        select: {
          order_id: true,
          total_price: true,
          quantity: true,
        },
      },
    },
  });

  let total_penjualan = 0;
  let total_barang = 0;
  const customerSet = new Set(); // untuk unique vendor_name

  for (const item of findPo) {
    if (!(await isValidUnixTimestamp(item.date))) continue;

    // hitung customer dari vendor_name
    if (item.vendor_name) {
      customerSet.add(item.vendor_name);
    }

    total_penjualan += item.total_price;

    // total barang & penjualan
    for (const poItem of item.purchase_order_item) {
      total_barang += poItem.quantity;
    }
  }

  const result = {
    total_penjualan,
    total_customer: customerSet.size,
    total_barang,
  };

  return result;
};
