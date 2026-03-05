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
    total_transactions: 0,
    total_income: 0,
    total_expense: 0,
    total_transfer: 0,
  };

  grouped.forEach(({ type, _count }) => {
    const count = _count._all;

    result.total_transactions += count;

    if (type === "income") result.total_income = count;
    if (type === "expense") result.total_expense = count;
    if (type === "transfer") result.total_transfer = count;
  });

  return result;
};
