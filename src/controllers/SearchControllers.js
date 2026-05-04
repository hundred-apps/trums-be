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
import CataloguesModel from "../models/CataloguesModel";
import Elastic from "../config/ElasticSearch";
import { HelperGetFiles } from "../helper/HelperFiles";
import { buildSearchV2Query } from "../helper/HelperSearchV2";
import { GetAllProductTrumecs } from "../services/ExternalApi";
import ps from "../models/PrismaModel";
import { HelperInvoiceRefence } from "../helper/HelperInvoice";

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

SearchControllers.post("/search-v2", async (req, res) => {
  try {
    let { q, page = 1, limit = 10, table } = await req.body;
    // let ProducTrumecs = [];
    const FindProductTrumecs = await GetAllProductTrumecs(q, page, limit);

    // if (FindProductTrumecs.data.length > 0) {
    //   for (const e of FindProductTrumecs.data) {
    //     ProducTrumecs.push({
    //       name: e.tittle,
    //       sn: e.partnumber,
    //       price: e.price,
    //       unit: e.unit,
    //       brand: e.brand !== "other" ? e.brand : null,
    //       store: e.store,
    //     });
    //   }
    // }

    page = Number(page);
    limit = Number(limit);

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
    });

    if (!query.success) {
      return res.status(404).json({
        success: false,
        message: query.message,
      });
    }

    const result = await Elastic.search({
      index: table,
      from,
      size: limit,
      query: query.message,
    });

    const data = result.hits.hits.map((item) => ({
      id: item._id,
      score: item._score,
      ...item._source,
    }));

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

SearchControllers.post(`/search-financial-data`, VerifyToken(), async (req, res) => {
  try {
    const clean = cleanObject(req.body);

    const { keyword, sort = "desc", limit = 10, offset = 1 } = clean;

    const skip = (+offset - 1) * +limit;

    // 🔍 WHERE dynamic
    let whereAdjTrans = {};
    let whereCatalogues = {};
    let whereInvoices = {};

    if (keyword) {
      whereAdjTrans = {
        name: {
          contains: keyword,
        },
      };

      whereCatalogues = {
        name: {
          contains: keyword,
        },
      };

      whereInvoices = {
        AND: [
          {
            reference: {
              not: null,
            },
          },
          {
            reference_id: {
              not: null,
            },
          },
          ...(keyword
            ? [
                {
                  OR: [
                    {
                      unique_code: {
                        contains: keyword,
                      },
                    },
                    {
                      customer_name: {
                        contains: keyword,
                      },
                    },
                    {
                      vendor_name: {
                        contains: keyword,
                      },
                    },
                    {
                      account_name: {
                        contains: keyword,
                      },
                    },
                    {
                      pic_name: {
                        contains: keyword,
                      },
                    },
                    {
                      approved_by_name: {
                        contains: keyword,
                      },
                    },
                  ],
                },
              ]
            : []),
        ],
      };
    }

    // 🚀 Query
    const [adjustment, catalogues, invoices] = await Promise.all([
      ps.adjustments_transaction.findMany({ where: whereAdjTrans }),
      ps.catalogues.findMany({ where: whereCatalogues }),
      ps.invoices.findMany({ where: whereInvoices }),
    ]);

    // 🧠 Mapping + normalize date
    const combined = [
      ...adjustment.map((i) => ({
        unique_id: i.unique_id,
        type: "adjustment_transaction",
        name: i.name || null,
        reference: i,
        created_at: i.created_at ? new Date(i.created_at) : new Date(0),
      })),
      ...catalogues.map((i) => ({
        unique_id: i.unique_id,
        type: "catalogues",
        name: i.name || null,
        reference: i,
        created_at: i.created_at ? new Date(i.created_at) : new Date(0),
      })),
      ...invoices.map((i) => ({
        unique_id: i.unique_id,
        type: "invoices",
        name: null,
        reference: i,
        created_at: i.created_at ? new Date(i.created_at) : new Date(0),
      })),
    ];

    // 🔃 SORT
    // combined.sort((a, b) => {
    //   const aTime = a.created_at.getTime();
    //   const bTime = b.created_at.getTime();

    //   if (aTime === bTime) {
    //     if (a.type === "adjustment_transaction") return -1;
    //     if (b.type === "adjustment_transaction") return 1;
    //     return 0;
    //   }

    //   return sort === "asc" ? aTime - bTime : bTime - aTime;
    // });

    // 📄 PAGINATION
    const paginated = combined.slice(skip, skip + +limit);

    const total = combined.length;

    // ❗ remove created_at
    const rawData = paginated.map(({ created_at, ...rest }) => rest);

    // 🚀 Inject HelperInvoiceRefence (PARALLEL)
    const finalData = await Promise.all(
      rawData.map(async (item) => {
        if (item.type === "invoices") {
          const ref = await HelperInvoiceRefence(item.reference);

          delete ref.history_payment;

          return {
            ...item,
            // data_reference: ref?.data_reference || null,
          };
        }

        return item;
      }),
    );

    const extra = {
      current_page: +offset,
      total_page: Math.ceil(total / +limit),
      total_data: total,
      data: finalData,
    };

    await BaseResponse(res, 200, req.result_token, finalData, "berhasil", true, extra);
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
});

export default SearchControllers;
