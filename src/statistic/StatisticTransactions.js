import TransactionsModel from "../models/finance_management/TransactionsModel";

export const StatisticTransactions = async (where) => {
  const grouped = await TransactionsModel.groupBy({
    by: ["type"],
    _count: {
      _all: true,
    },
    where,
  });

  let result = {
    total: 0,
    total_masuk: 0,
    total_keluar: 0,
    total_transfer: 0,
  };

  grouped.forEach(({ type, _count }) => {
    const count = _count._all;

    result.total += count;

    if (type === "income") result.total_masuk = count;
    if (type === "expense") result.total_keluar = count;
    if (type === "transfer") result.total_transfer = count;
  });

  return result;
};
