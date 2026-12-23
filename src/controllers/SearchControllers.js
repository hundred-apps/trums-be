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
import { StatisticInquiryNoPrice } from "../statistic/StatisticInquiryNoPrice";
import { StatisticInquiryOnProgress } from "../statistic/StatisticInquiryOnProgress";
import { StatisticRabPendingApproval } from "../statistic/StatisticRabPendingApproval";
import { StatisticPricetag } from "../statistic/StatisticPricetag";
import { StatisticPurchaseOrder } from "../statistic/StatisticPurchaseOrder";
import { StatisticPurchaseRequest } from "../statistic/StatisticPurchaseRequest";
import { StatisticInvoices } from "../statistic/StatisticInvoices";
import { StatisticTransactions } from "../statistic/StatisticTransactions";
import { StatisticInventories } from "../statistic/StatisticInventories";
import { StatisticPenjualan } from "../statistic/StatisticPenjualan";
import { buildSearchV2Query, SEARCH_QUERIES } from "../helper/HelperSearchV2";
import Elastic, { resolveElasticIndex } from "../config/ElasticSearch";
import { SearchWithElastic } from "../libs/ElasticSearch.service";
import { HelperRelation } from "../helper/HelperSearch";
import { HelperAttachImages } from "../helper/HelperFiles";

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

    let combinedData = HandleSearch.data || [];
    let totalData = HandleSearch.total || 0;

    if ((keyword || HandleSearch.ess) && HandleSearch?.data?.length === 0) {
      try {
        const HandleSearchElastic = await SearchWithElastic({
          table,
          q: keyword,
          page: offset,
          limit,
          column: HandleSearch.column,
        });

        if (HandleSearchElastic?.data?.length) {
          const { reference, ...Datarelation } = req.relation;

          if (table !== "canvassing_vendor") {
            await HelperRelation(HandleSearchElastic.data, table, reference);
          }

          const existingIds = new Set(combinedData.map((item) => item.unique_id));

          combinedData.push(...HandleSearchElastic.data.filter((item) => !existingIds.has(item.unique_id)));

          if (totalData === 0) {
            totalData += HandleSearchElastic.total || 0;
          }
        }
      } catch (error) {
        // console.error("[ELASTIC]", {
        //   message: error.message,
        //   table,
        //   keyword,
        // });
      }
    }

    await HelperAttachImages(combinedData, table);

    const extra = {
      current_page: +offset,
      total_page: Math.ceil(totalData / +limit),
      total_data: totalData,
      data: combinedData,
    };

    await BaseResponse(res, 200, req.result_token, combinedData, "berhasil", true, extra);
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

SearchControllers.post(`/statistic/inquiry-no-price`, VerifyToken(), async (req, res) => {
  try {
    const data = cleanObject(req.body);

    const { current_page, total_page, total_data, ...result } = await StatisticInquiryNoPrice(data);

    return await BaseResponse(res, 200, req.result_token, result, "berhasil", true, {
      current_page,
      total_page,
      total_data,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
});

SearchControllers.post(`/statistic/inquiry-on-progress`, VerifyToken(), async (req, res) => {
  try {
    const data = cleanObject(req.body);

    const result = await StatisticInquiryOnProgress(data);

    return await BaseResponse(res, 200, req.result_token, result, "berhasil", true);
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
});

SearchControllers.post(`/statistic/rab-pending-approval`, VerifyToken(), async (req, res) => {
  try {
    const data = cleanObject(req.body);

    const { current_page, total_page, total_data, ...result } = await StatisticRabPendingApproval(data);

    return await BaseResponse(res, 200, req.result_token, result, "berhasil", true, {
      current_page,
      total_page,
      total_data,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
});

SearchControllers.post("/search-v2", async (req, res) => {
  try {
    let { q, page = 1, limit = 10, table, column, offset = 1 } = await req.body;

    page = Number(page);
    if (limit === null) {
      throw new Error("limit is required");
    } else {
      if (+limit) {
      } else {
        throw new Error("limit is number");
      }
    }

    if (!table) {
      return res.status(404).json({
        success: false,
        message: "table harus di isi",
      });
    }

    const from = (page - 1) * limit;

    const query = buildSearchV2Query({
      table,
      q,
      page: offset,
      limit,
      column,
    });

    if (!query.success) {
      return res.status(404).json({
        success: false,
        message: query.message,
      });
    }

    const result = await Elastic.search({
      index: resolveElasticIndex(table),
      from,
      size: limit,
      query: query.message,
    });

    const data = result.hits.hits.map((item) => ({
      id: item._id,
      score: item._score,
      ...item._source,
    }));

    await HelperAttachImages(data, table);

    const total = result.hits.total.value;

    return res.status(200).json({
      success: true,
      message: "Berhasil ambil data",
      pagination: {
        page,
        limit,
        total,
        total_page: Math.ceil(total / limit),
      },
      data,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message,
    });
  }
});

// satu query
SearchControllers.post("/global-search", async (req, res) => {
  try {
    let { q, limit = 5 } = req.body;

    limit = Number(limit);

    if (!q?.trim()) {
      return res.status(400).json({
        success: false,
        message: "keyword harap di isi",
      });
    }
    const indexes = Object.keys(SEARCH_QUERIES);

    const built = indexes.map((table) => ({
      table,
      query: buildSearchV2Query({ table, q }),
    }));

    const valid = built.filter((b) => b.query.success);

    if (valid.length === 0) {
      return res.status(200).json({
        success: true,
        message: "Berhasil ambil data",
        total_module: 0,
        data: [],
      });
    }

    const body = valid.flatMap(({ table, query }) => [
      { index: resolveElasticIndex(table) },
      { size: limit, query: query.message },
    ]);

    const { responses } = await Elastic.msearch({ body });

    const data = valid
      .map(({ table }, i) => {
        const hits = responses[i]?.hits?.hits ?? [];
        if (hits.length === 0) return null;
        return {
          table,
          total: hits.length,
          data: hits.map((item) => ({
            id: item._id,
            score: item._score,
            ...item._source,
          })),
        };
      })
      .filter(Boolean);

    await Promise.all(data.map((group) => HelperAttachImages(group.data, group.table)));

    return res.status(200).json({
      success: true,
      message: "Berhasil ambil data",
      total_module: data.length,
      data,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message,
    });
  }
});
export default SearchControllers;
