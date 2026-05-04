import express from "express";
import ps from "../../models/PrismaModel";
import { VerifyToken } from "../../libs/jwt";
import { ServiceTransactions } from "../../services/finance_management/Transactions";
import UploadFile from "../../libs/HandleUpload";
import { BaseResponse } from "../../libs/BaseRespon";
import { HelperDelete } from "../../helper/HelperDelete";
import { DeleteFiles } from "../../libs/DeleteFiles";
import { HelperSetupFiles } from "../../helper/HelperFiles";
import cleanObject from "../../libs/CleanObject";
import { HelperInvoiceRefence } from "../../helper/HelperInvoice";

const TransactionsControllers = express.Router();

// create
TransactionsControllers.post(`/transaction-create`, UploadFile.any("files"), VerifyToken(), async (req, res) => {
  const files = req.files || [];

  let savedFiles = files;
  try {
    var data = await req.body;
    const { result_token } = await req;

    data = { ...data, created_by: result_token?.unique_id || "52c4608c2f126708211b9e0a60eaf050" };

    const { rootFiles, itemFilesMap } = await HelperSetupFiles(files, req.body, ["transaction_items"]);
    data.files = rootFiles;

    data.transaction_items = (data.transaction_items || []).map((item, i) => ({
      ...item,
      files: itemFilesMap["transaction_items"]?.[i] || [],
    }));

    const transaction = await new ServiceTransactions(data);
    const upsert = await ps.$transaction(async (tx) => {
      return await transaction.upsert(tx);
    });

    await BaseResponse(res, 201, req.result_token, upsert.message);
  } catch (error) {
    if (savedFiles && savedFiles?.length >= 1) {
      for (const filePath of savedFiles) {
        await DeleteFiles(filePath.filename);
      }
    }

    res.status(500).json({
      success: false,
      error: error.message,
    });
  }
});

// read
TransactionsControllers.get(`/transaction-read/:uid?`, VerifyToken(), async (req, res) => {
  try {
    const { uid } = await req.params;
    const { page = 1, limit = 10 } = req.query;
    const filter = req.body;

    const data = {
      unique_id: uid,
      page,
      limit,
      filter,
    };

    var result;
    const transaction = await new ServiceTransactions(data);

    if (uid) {
      const find = await transaction.get();

      if (!find) {
        return await BaseResponse(res, 404, req.result_token, result, "data tidak ditemukan", false);

        return;
      }

      result = find;
    } else {
      const find = await transaction.getAll();
      result = find;
    }

    await BaseResponse(res, 200, req.result_token, result);
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message,
    });
  }
});

// delete
TransactionsControllers.post(`/transaction-delete`, VerifyToken(), async (req, res) => {
  try {
    var data = await req.body;
    const { result_token } = await req;

    const upsert = await ps.$transaction(async (tx) => {
      for (const e of data) {
        const hapusData = { unique_id: e, created_by: result_token?.unique_id };
        const hapus = await HelperDelete(tx, "transactions", hapusData, true);
      }
    });

    await BaseResponse(res, 201, req.result_token, false, "berhasil delete");
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message,
    });
  }
});

TransactionsControllers.post(`/search-financial-data`, VerifyToken(), async (req, res) => {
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

export default TransactionsControllers;
