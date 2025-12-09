import express from "express";
import { VerifyToken } from "../libs/jwt";
import { handleTableSearch, search } from "../libs/HandleSearch";
import DistrictModel from "../models/DistrictsModel";
import VillageModel from "../models/VillageModel";
import { BaseResponse } from "../libs/BaseRespon";

const SearchControllers = express.Router();

SearchControllers.post(`/search`, VerifyToken(), async (req, res) => {
  try {
    const { result_token, body } = await req;
    const { table, keyword, column, sort, limit = 10, offset = 1, filter } = req.body;
    const skip = (+offset - 1) * +limit;

    if (limit === null) {
      throw new Error("limit is required");
    } else {
      if (+limit) {
      } else {
        throw new Error("limit is number");
      }
    }

    const HandleSearch = await handleTableSearch(table, column, keyword, sort, skip, +limit, filter, req.relation);

    if (!HandleSearch) {
      await BaseResponse(res, 404, req.result_token, false, "table not found", false);
      return;
    }

    const extra = {
      current_page: +offset,
      total_page: Math.ceil(HandleSearch.total / +limit),
      total_data: HandleSearch.total,
      data: HandleSearch.data,
    };

    await BaseResponse(res, 200, req.result_token, HandleSearch.data, "berhasil", true, extra);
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
        data.name,
        data.districts?.name,
        data.districts?.regencies?.name,
        data.districts?.regencies?.province?.name,
      ]
        .filter(Boolean) // buang null, undefined, "" atau false
        .join(", ");

      return {
        id: data.id,
        name: locationString,
      };
    });

    const total = await VillageModel.count({ where: whereClause });

    const extra = {
      current_page: +offset,
      total_page: Math.ceil(total / +limit),
      total_data: total,
      // data: formattedResult,
    };

    return await BaseResponse(res, 200, req.result_token, formattedResult, "berhasil", true, extra);
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
});
export default SearchControllers;
