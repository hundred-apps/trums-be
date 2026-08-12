import express from "express";
import InvoicesModel from "../../models/finance_management/InvoicesModel";
import { ServiceInvoices } from "../../services/finance_management/Invoices";
import { VerifyToken } from "../../libs/jwt";
import UploadFile from "../../libs/HandleUpload";
import { BaseResponse } from "../../libs/BaseRespon";
import { HelperDelete } from "../../helper/HelperDelete";
import ps from "../../models/PrismaModel";
import { DeleteFiles } from "../../libs/DeleteFiles";
import { HelperSetupFiles } from "../../helper/HelperFiles";
import { sendWhatsappNotification } from "../../libs/SendNotificationWhatsapp";
import { handleTableSearch } from "../../libs/HandleSearch";
import cleanObject from "../../libs/CleanObject";
import AdjustmentsTransactionModel from "../../models/AdjustmentsTransactionModel";
import ReferenceTransactionAdjustmentModel from "../../models/ReferenceTransactionAdjustmentModel";
import CanvassingItemModel from "../../models/scm/CanvassingItemModel";
import CanvassingVendorModel from "../../models/scm/CanvassingVendorModel";
import CanvassingModel from "../../models/scm/CanvassingModel";

const InvoiceControllers = express.Router();

// create
InvoiceControllers.post(`/invoice-create`, UploadFile.any("files"), VerifyToken(), async (req, res) => {
  const files = req.files || [];

  let savedFiles = files;
  try {
    var data = await req.body;
    const { result_token } = await req;

    data = { ...data, created_by: result_token?.unique_id || "52c4608c2f126708211b9e0a60eaf050" };

    const { rootFiles, itemFilesMap } = await HelperSetupFiles(files, req.body, ["invoice_items"]);
    data.files = rootFiles;

    data.invoice_items = (data.invoice_items || []).map((item, i) => ({
      ...item,
      files: itemFilesMap["invoice_items"]?.[i] || [],
    }));

    const invoice = await new ServiceInvoices(data);
    const upsert = await ps.$transaction(
      async (tx) => {
        return await invoice.upsert(tx);
      },
      {
        maxWait: 10000,
        timeout: 20000,
      },
    );

    if (upsert.success && upsert.notification) {
      upsert.message.requester = data.created_by;

      void sendWhatsappNotification("upload_faktur", upsert.message);
    }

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
InvoiceControllers.get(`/invoice-read/:uid?`, VerifyToken(), async (req, res) => {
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
    const invoice = await new ServiceInvoices(data);

    if (uid) {
      const find = await invoice.get();

      if (!find) {
        return await BaseResponse(res, 404, req.result_token, result, "data tidak ditemukan", false);

        return;
      }

      result = find;
    } else {
      const find = await invoice.getAll();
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
InvoiceControllers.post(`/invoice-delete`, VerifyToken(), async (req, res) => {
  try {
    var data = await req.body;
    const { result_token } = await req;

    const upsert = await ps.$transaction(async (tx) => {
      for (const e of data) {
        const hapusData = { unique_id: e, created_by: result_token?.unique_id };
        const hapus = await HelperDelete(tx, "invoices", hapusData, true);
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

InvoiceControllers.post(`/invoice-list-report`, VerifyToken(), async (req, res) => {
  try {
    const clean = cleanObject(req.body);
    const table = "invoices";

    var { keyword, column = null, sort = null, limit = 10, offset = 1, filter = null } = clean;
    const skip = (+offset - 1) * +limit;

    if (limit === null) {
      throw new Error("limit is required");
    } else {
      if (+limit) {
      } else {
        throw new Error("limit is number");
      }
    }

    column.push({ type: "out" });

    const HandleSearch = await handleTableSearch(table, column, keyword, sort, skip, +limit, filter, req.relation);

    if (!HandleSearch) {
      await BaseResponse(res, 404, req.result_token, false, "table not found", false);
      return;
    }

    let combinedData = HandleSearch.data || [];
    let totalData = HandleSearch.total || 0;

    if (combinedData.length > 0) {
      for (const e of combinedData) {
        e.total_po = 0;
        e.total_harga_jual = 0;
        e.total_harga_beli = 0;
        e.biaya_lain_lain = 0;
        e.ppn_masukan = 0;
        e.ppn_keluaran = 0;
        e.total_fee = 0;
        e.profit = 0;

        if (e.data_reference) {
          e.total_po += e.data_reference.total_price;

          if (e.data_reference?.purchase_order_item && e.data_reference?.purchase_order_item.length > 0) {
            for (const PoItem of e.data_reference.purchase_order_item) {
              const findSellingPrice = await CanvassingItemModel.findFirst({
                where: {
                  reference: "so_item",
                  reference_id: PoItem.unique_id,
                },
              });

              if (findSellingPrice) {
                e.total_harga_jual += findSellingPrice.unit_selling_price;

                const findBuyingPrice = await CanvassingVendorModel.findFirst({
                  where: {
                    // reference: "purchase_order_item",
                    // reference_id: PoItem.unique_id,
                    canvassing_item_id: findSellingPrice.unique_id,
                  },
                });

                if (findBuyingPrice) {
                  e.total_harga_beli += findBuyingPrice.unit_price;
                }
              }
            }

            delete e.data_reference.purchase_order_item;

            const findCanvassing = await CanvassingModel.findFirst({
              where: {
                reference: "so",
                reference_id: e.data_reference.unique_id,
              },
            });

            if (findCanvassing) {
              const findBiayaLain = await ReferenceTransactionAdjustmentModel.findMany({
                where: {
                  reference: "canvassing",
                  reference_id: findCanvassing.unique_id,
                },
                include: {
                  adjustments_transaction: true,
                },
              });

              const getAmount = (item) => Number(item.amount) || 0;

              for (const item of findBiayaLain) {
                const name = (item.adjustments_transaction?.name || "").toUpperCase();
                const isPPN = name.includes("PPN");
                const isFee = name.includes("FEE");

                if (isPPN) {
                  if (item.include === false) {
                    e.ppn_masukan += getAmount(item);
                  } else if (item.include === true) {
                    e.ppn_keluaran += getAmount(item);
                  }
                } else if (isFee) {
                  e.total_fee += getAmount(item);
                } else {
                  e.biaya_lain_lain += getAmount(item);
                }
              }
            }
          }

          e.profit =
            e.total_harga_jual - e.total_harga_beli - e.biaya_lain_lain - e.total_fee - e.ppn_keluaran + e.ppn_masukan;
        }
      }
    }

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

export default InvoiceControllers;
