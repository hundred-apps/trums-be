import express from "express";
import { VerifyToken } from "../libs/jwt";
import { handleTableSearch, search } from "../libs/HandleSearch";
import DistrictModel from "../models/DistrictsModel";
import VillageModel from "../models/VillageModel";

const SearchControllers = express.Router();

// SEARCH
SearchControllers.post(`/search-test`, VerifyToken(), async (req, res) => {
  try {
    const { result_token, body } = await req;
    const { table, keyword, column, sort, limit, offset } = req.body;
    const skip = (+offset - 1) * +limit;
    // const cekAction = result_token.user_permissions.some((e) => e.permission.slug === `read_${body.table}`);

    // if (!cekAction) {
    //   return res.status(403).json({
    //     success: false,
    //     message: "not permitted",
    //   });
    // }

    const HandleSearch = await search(table, keyword, column, sort, skip, +limit);

    if (!HandleSearch) {
      return res.status(500).json({
        success: false,
        message: "table not found",
      });
    }

    res.status(200).json({
      success: true,
      current_page: +offset,
      total_page: Math.ceil(HandleSearch.total / +limit),
      total_data: HandleSearch.total,
      data: HandleSearch.result,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
});

SearchControllers.post(`/search`, VerifyToken(), async (req, res) => {
  try {
    const { result_token, body } = await req;
    const { table, keyword, column, sort, limit, offset, filter } = req.body;
    const skip = (+offset - 1) * +limit;

    if (limit === null) {
      throw new Error("limit is required");
    } else {
      if (+limit) {
      } else {
        throw new Error("limit is number");
      }
    }

    // const cekAction = result_token.user_permissions.some((e) => e.permission.slug === `read_${body.table}`);

    // if (!cekAction) {
    //   return res.status(403).json({
    //     success: false,
    //     message: "not permitted",
    //   });
    // }

    const HandleSearch = await handleTableSearch(table, column, keyword, sort, skip, +limit, filter);

    if (!HandleSearch) {
      return res.status(500).json({
        success: false,
        message: "table not found",
      });
    }

    console.log(HandleSearch.total_page);

    res.status(200).json({
      success: true,
      current_page: +offset,
      total_page: Math.ceil(HandleSearch.total / +limit),
      total_data: HandleSearch.total,
      data: HandleSearch.result,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
});
SearchControllers.post(`/search-indonesia`, VerifyToken(), async (req, res) => {
  try {
    const { table, keyword, column, sort, limit, offset } = req.body;
    const skip = (+offset - 1) * +limit;
    const [desa, kota, ...provArr] = keyword.split(",");
    const provinsi = provArr.join(" ") || "";

    const AND = [];

    if (kota) {
      AND.push({
        districts: {
          regencies: {
            name: { contains: kota },
          },
        },
      });
    }

    if (provinsi) {
      AND.push({
        districts: {
          regencies: {
            province: { name: { contains: provinsi } },
          },
        },
      });
    }

    const whereClause = {
      OR: [
        { name: { contains: desa } },
        { districts: { name: { contains: desa } } },
        {
          districts: {
            regencies: {
              name: {
                contains: desa,
              },
            },
          },
        },
        {
          districts: {
            regencies: {
              province: {
                name: {
                  contains: desa,
                },
              },
            },
          },
        },
      ],
      AND,
    };

    const include = {
      districts: {
        include: {
          regencies: { include: { province: true } },
        },
      },
    };

    const result = await VillageModel.findMany({
      where: whereClause,
      include,
      skip: +skip,
      take: +limit,
    });

    const formattedResult = result.map((data) => {
      const locationString = [
        data.id,
        data.name,
        data.districts?.name,
        data.districts?.regencies?.name,
        data.districts?.regencies?.province?.name,
      ].join(", ");

      return {
        id: data.id,
        name: locationString,
      };
    });

    const total = await VillageModel.count({ where: whereClause });

    res.status(200).json({
      success: true,
      current_page: +offset,
      total_page: Math.ceil(total / +limit),
      total_data: total,
      data: formattedResult,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
});
export default SearchControllers;
