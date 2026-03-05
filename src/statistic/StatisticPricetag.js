import PriceTagModel from "../models/PricetagModel";

export const StatisticPricetag = async (where) => {
  var result = await PriceTagModel.count({ where });

  return {
    total_pricetag: result,
  };
};
