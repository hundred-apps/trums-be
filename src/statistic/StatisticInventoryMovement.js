import InventoriyMovementModel from "../models/inventory_management/InventoriesMovementModel";

export const StatisticInventoryMovement = async (where) => {
  const [total_inventory_movement, typeGroup, statusGroup] = await Promise.all([
    InventoriyMovementModel.count({
      where,
    }),

    InventoriyMovementModel.groupBy({
      by: ["type"],
      where,
      _count: { _all: true },
    }),

    InventoriyMovementModel.groupBy({
      by: ["status"],
      where,
      _count: { _all: true },
    }),
  ]);

  let totalIn = 0;
  let totalOut = 0;
  let totalReady = 0;
  let totalDelivery = 0;

  typeGroup.forEach((item) => {
    if (item.type === "in") totalIn = item._count._all;
    if (item.type === "out") totalOut = item._count._all;
  });

  statusGroup.forEach((item) => {
    if (item.status === "ready") totalReady = item._count._all;
    if (item.status === "delivery") totalDelivery = item._count._all;
  });

  const result = {
    total_inventory_movement,
    total_in: totalIn,
    total_out: totalOut,
    total_ready: totalReady,
    total_delivery: totalDelivery,
  };

  return result;
};
