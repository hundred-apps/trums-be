import BrandsModel from "../models/BrandsModel";

export const StatisticBrands = async (where) => {
  const grouped = await BrandsModel.groupBy({
    by: ["parent_id"],
    where,
    _count: {
      _all: true,
    },
  });

  let total_brands = 0;
  let brandUtama = 0;
  let subBrand = 0;

  grouped.forEach((item) => {
    total_brands += item._count._all;

    if (item.parent_id === null) {
      brandUtama = item._count._all;
    } else {
      subBrand += item._count._all;
    }
  });

  return {
    total_brands,
    total_brands_utama: brandUtama,
    total_sub_brands: subBrand,
  };
};
