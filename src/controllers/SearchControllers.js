import express from "express";
import { VerifyToken } from "../libs/jwt";
import { handleTableSearch } from "../libs/HandleSearch";
import VillageModel from "../models/VillageModel";
import { BaseResponse } from "../libs/BaseRespon";
import { StatisticBrands } from "../statistic/StatisticBrands";
import cleanObject from "../libs/CleanObject";
import { StatisticInventoryMovement } from "../statistic/StatisticInventoryMovement";
import { StatisticCanvassing } from "../statistic/StatisticCanvassing";
import { StatisticInquiries } from "../statistic/StatisticInquiries";
import { StatisticRab } from "../statistic/StatisticRab";
import { StatisticPricetag } from "../statistic/StatisticPricetag";
import { StatisticPurchaseOrder } from "../statistic/StatisticPurchaseOrder";
import { StatisticPurchaseRequest } from "../statistic/StatisticPurchaseRequest";
import { StatisticInvoices } from "../statistic/StatisticInvoices";
import { StatisticTransactions } from "../statistic/StatisticTransactions";
import { StatisticInventories } from "../statistic/StatisticInventories";
import { StatisticPenjualan } from "../statistic/StatisticPenjualan";

const SearchControllers = express.Router();

SearchControllers.post(`/search`, VerifyToken(), async (req, res) => {
  try {
    const clean = cleanObject(req.body);

    const { table, keyword, column = null, sort = null, limit = 10, offset = 1, filter = null } = clean;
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

SearchControllers.post(`/statistic`, VerifyToken(), async (req, res) => {
  try {
    var data = await req.body;
    var result;

    data = await cleanObject(data);

    if (!data.table) {
      throw new Error("Table is required");
    }

    let whereClause = {};

    const tableDate = ["penjualan"];
    if (tableDate.includes(data.table)) {
      if (data.start_date || data.end_date) {
        whereClause.date = {};

        if (data.start_date) {
          whereClause.date.gte = +data.start_date;
        }

        if (data.end_date) {
          whereClause.date.lte = +data.end_date;
        }
      }
    } else {
      if (data.start_date || data.end_date) {
        whereClause.created_at = {};

        if (data.start_date) {
          whereClause.created_at.gte = +data.start_date;
        }

        if (data.end_date) {
          whereClause.created_at.lte = +data.end_date;
        }
      }
    }

    const tableInOut = ["pricetag", "invoices"];
    if (tableInOut.includes(data.table)) {
      if (data.type) {
        if (data.type !== "in" && data.type !== "out") {
          throw new Error("type harus in atau out");
        }

        whereClause.type = data.type;
      }
    }

    switch (data.table) {
      case "brands":
        result = await StatisticBrands(whereClause);
        break;
      case "inventories":
        result = await StatisticInventories(whereClause);
        break;
      case "inventory_movement":
        result = await StatisticInventoryMovement(whereClause);
        break;
      case "canvassing":
        result = await StatisticCanvassing(whereClause, data);
        break;
      case "inquiries":
        result = await StatisticInquiries(whereClause);
        break;
      case "rab":
        result = await StatisticRab(whereClause);
        break;
      case "pricetag":
        result = await StatisticPricetag(whereClause, data);
        break;
      case "purchase_order":
        result = await StatisticPurchaseOrder(whereClause, data);
        break;
      case "purchase_request":
        result = await StatisticPurchaseRequest(whereClause);
        break;
      case "invoices":
        result = await StatisticInvoices(whereClause);
        break;
      case "transactions":
        result = await StatisticTransactions(whereClause);
        break;
      case "penjualan":
        if (data.type) {
          if (data.type !== "po" && data.type !== "so") {
            throw new Error("type harus po atau so");
          }

          whereClause.type = data.type;
        } else {
          whereClause.type = "so";
        }
        result = await StatisticPenjualan(whereClause);
        break;
      default:
        throw new Error("Table tidak ditemukan");
    }

    return await BaseResponse(res, 200, req.result_token, result, "berhasil", true);
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
});
export default SearchControllers;
