import PriceTagModel from "../models/PricetagModel";

export const StatisticPricetag = async (where, data) => {
  // if (data.type) {
  //   if (data.type !== "in" && data.type !== "out") {
  //     throw new Error("type harus in atau out");
  //   }

  //   where.type = data.type;
  // }

  const total_pricetag = await PriceTagModel.count({ where });

  const vendors = await PriceTagModel.groupBy({
    by: ["owner_id"],
    where,
  });

  return {
    total_pricetag,
    total_vendor: vendors.length,
  };
};
