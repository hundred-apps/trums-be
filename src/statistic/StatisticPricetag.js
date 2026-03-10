import PriceTagModel from "../models/PricetagModel";

export const StatisticPricetag = async (where, data) => {
  const total_pricetag = await PriceTagModel.count({ where });

  const field = data?.type === "out" ? "to_id" : "owner_id";

  const vendors = await PriceTagModel.groupBy({
    by: [field],
    where,
  });

  return {
    total_pricetag,
    total_vendor: vendors.length,
  };
};
