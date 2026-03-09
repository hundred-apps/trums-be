import TransactionsModel from "../models/finance_management/TransactionsModel";

export const StatisticTransactions = async (where) => {
  const grouped = await TransactionsModel.groupBy({
    by: ["type"],
    where,
    _sum: {
      amount: true,
    },
    _count: {
      _all: true,
    },
  });

  let result = {
    total_transactions: 0,
    total_income: 0,
    total_expense: 0,
    total_transfer: 0,
  };

  grouped.forEach(({ type, _count, _sum }) => {
    const count = _count._all;
    const amount = _sum.amount || 0;

    result.total_transactions += count;

    if (type === "income") result.total_income = amount;
    if (type === "expense") result.total_expense = amount;
    if (type === "transfer") result.total_transfer = amount;
  });

  return result;
};
