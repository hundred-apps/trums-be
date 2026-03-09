import CanvassingModel from "../models/scm/CanvassingModel";

export const StatisticRab = async (where) => {
  const grouped = await CanvassingModel.groupBy({
    by: ["status"],
    where,
    _count: {
      _all: true,
    },
  });

  const rabStatuses = ["rab", "pending_approval_rab", "done", "cancel"];

  let result = {
    total_rab: 0,
    total_waiting_approve: 0,
    total_done: 0,
    total_cancel: 0,
  };

  grouped.forEach(({ status, _count }) => {
    if (rabStatuses.includes(status)) {
      result.total_rab += _count._all;
    }

    if (status === "pending_approval_rab") result.total_waiting_approve = _count._all;
    if (status === "done") result.total_done = _count._all;
    if (status === "cancel") result.total_cancel = _count._all;
  });

  return result;
};
