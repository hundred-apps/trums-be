import CanvassingModel from "../models/scm/CanvassingModel";

export const StatisticCanvassing = async (where) => {
  const grouped = await CanvassingModel.groupBy({
    by: ["status"],
    where,
    _count: {
      _all: true,
    },
  });

  const result = {
    total_canvassing: 0,
    total_waiting_approve: 0,
    total_done: 0,
  };

  grouped.forEach(({ status, _count }) => {
    if (status !== "draft") result.total_canvassing += _count._all;
    if (status === "pending_approval") result.total_waiting_approve = _count._all;
    if (status === "done") result.total_done = _count._all;
  });

  return result;
};
