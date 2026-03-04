import InvoicesModel from "../models/finance_management/InvoicesModel";

export const StatisticInvoices = async (where) => {
  const grouped = await InvoicesModel.groupBy({
    by: ["status"],
    _sum: {
      total_amount: true,
    },
    _count: {
      _all: true,
    },
    where,
  });

  let result = {
    total: 0, // jumlah seluruh invoice
    total_nominal: 0, // total nominal seluruh invoice
    total_draft: 0,
    total_diterima: 0,
    total_dibayar: 0,
    total_belum_dibayar: 0,
  };

  grouped.forEach(({ status, _sum, _count }) => {
    const count = _count._all;
    const nominal = Number(_sum.total_amount) || 0;

    // total seluruh data
    result.total += count;

    // total seluruh nominal
    result.total_nominal += nominal;

    // nominal per status
    if (status === "draft") result.total_draft = nominal;
    if (status === "received") result.total_diterima = nominal;
    if (status === "paid") result.total_dibayar = nominal;
    if (status === "unpaid") result.total_belum_dibayar = nominal;
  });

  return result;
};
