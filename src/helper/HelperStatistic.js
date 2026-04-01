import { isValidUnixTimestamp } from "./HelperLaporan";

export const calcStats = async (poList) => {
  let total_penjualan = 0;
  let total_barang = 0;
  const customerSet = new Set();

  for (const item of poList) {
    if (!(await isValidUnixTimestamp(item.date))) continue;
    if (item.vendor_name) customerSet.add(item.vendor_name);
    total_penjualan += item.total_price;
    for (const poItem of item.purchase_order_item) {
      total_barang += poItem.quantity;
    }
  }

  return { total_penjualan, total_barang, total_customer: customerSet.size };
};

export const calcGrowth = (curr, prev) => {
  if (prev === 0 && curr === 0) return { growth: "stabil", percent: 0 }; // ✅ dua-duanya kosong
  if (prev === 0) return { growth: curr > 0 ? "naik" : "stabil", percent: 100 }; // prev kosong tapi curr ada

  const diff = curr - prev;
  const percent = parseFloat(((diff / prev) * 100).toFixed(2));
  return {
    growth: diff > 0 ? "naik" : diff < 0 ? "turun" : "stabil",
    percent: Math.abs(percent),
  };
};
