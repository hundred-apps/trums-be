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
import { HelperFilter } from "../../helper/HelperSearch";
import PurchaseOrderItemModel from "../../models/PurchaseOrderItemModel";
import PurchaseOrder from "../../models/PurchaseOrderModel";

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

// InvoiceControllers.post(`/invoice-list-report`, VerifyToken(), async (req, res) => {
//   try {
//     const clean = cleanObject(req.body);
//     const table = "invoices";

//     var { keyword, column = null, sort = null, limit = 10, offset = 1, filter = null } = clean;
//     const skip = (+offset - 1) * +limit;

//     if (limit === null) {
//       throw new Error("limit is required");
//     } else {
//       if (+limit) {
//       } else {
//         throw new Error("limit is number");
//       }
//     }

//     column.push({ type: "out" });

//     const HandleSearch = await handleTableSearch(table, column, keyword, sort, skip, +limit, filter, req.relation);

//     if (!HandleSearch) {
//       await BaseResponse(res, 404, req.result_token, false, "table not found", false);
//       return;
//     }

//     let combinedData = HandleSearch.data || [];
//     let totalData = HandleSearch.total || 0;

//     if (combinedData.length > 0) {
//       for (const e of combinedData) {
//         e.total_po = 0;
//         e.total_harga_jual = 0;
//         e.total_harga_beli = 0;
//         e.biaya_lain_lain = 0;
//         e.ppn_masukan = 0;
//         e.ppn_keluaran = 0;
//         e.total_fee = 0;
//         e.profit = 0;

//         if (e.data_reference) {
//           e.total_po += e.data_reference.total_price;

//           if (e.data_reference?.purchase_order_item && e.data_reference?.purchase_order_item.length > 0) {
//             for (const PoItem of e.data_reference.purchase_order_item) {
//               const findSellingPrice = await CanvassingItemModel.findFirst({
//                 where: {
//                   reference: "so_item",
//                   reference_id: PoItem.unique_id,
//                 },
//               });

//               if (findSellingPrice) {
//                 e.total_harga_jual += findSellingPrice.unit_selling_price;

//                 const findBuyingPrice = await CanvassingVendorModel.findFirst({
//                   where: {
//                     // reference: "purchase_order_item",
//                     // reference_id: PoItem.unique_id,
//                     canvassing_item_id: findSellingPrice.unique_id,
//                   },
//                 });

//                 if (findBuyingPrice) {
//                   e.total_harga_beli += findBuyingPrice.unit_price;
//                 }
//               }
//             }

//             delete e.data_reference.purchase_order_item;

//             const findCanvassing = await CanvassingModel.findFirst({
//               where: {
//                 reference: "so",
//                 reference_id: e.data_reference.unique_id,
//               },
//             });

//             if (findCanvassing) {
//               const findBiayaLain = await ReferenceTransactionAdjustmentModel.findMany({
//                 where: {
//                   reference: "canvassing",
//                   reference_id: findCanvassing.unique_id,
//                 },
//                 include: {
//                   adjustments_transaction: true,
//                 },
//               });

//               const getAmount = (item) => Number(item.amount) || 0;

//               for (const item of findBiayaLain) {
//                 const name = (item.adjustments_transaction?.name || "").toUpperCase();
//                 const isPPN = name.includes("PPN");
//                 const isFee = name.includes("FEE");

//                 if (isPPN) {
//                   if (item.include === false) {
//                     e.ppn_masukan += getAmount(item);
//                   } else if (item.include === true) {
//                     e.ppn_keluaran += getAmount(item);
//                   }
//                 } else if (isFee) {
//                   e.total_fee += getAmount(item);
//                 } else {
//                   e.biaya_lain_lain += getAmount(item);
//                 }
//               }
//             }
//           }

//           e.profit =
//             e.total_harga_jual - e.total_harga_beli - e.biaya_lain_lain - e.total_fee - e.ppn_keluaran + e.ppn_masukan;
//         }
//       }
//     }

//     if (filter) {
//       const newFilter = await HelperFilter(filter);

//       if (Object.keys(newFilter).length > 0) {
//         // searchConditions.AND.push(newFilter);

//         console.log(newFilter);
//       }
//     }

//     const extra = {
//       current_page: +offset,
//       total_page: Math.ceil(totalData / +limit),
//       total_data: totalData,
//       data: combinedData,
//     };

//     await BaseResponse(res, 200, req.result_token, combinedData, "berhasil", true, extra);
//   } catch (error) {
//     res.status(500).json({
//       success: false,
//       message: error.message,
//     });
//   }
// });

// ============================================================
// UTILITAS: apply operator (lte/gte/lt/gt/eq) ke satu value
// ============================================================
function matchOperator(value, condition) {
  return Object.entries(condition).every(([op, target]) => {
    switch (op) {
      case "lte":
        return value <= target;
      case "gte":
        return value >= target;
      case "lt":
        return value < target;
      case "gt":
        return value > target;
      case "eq":
        return value === target;
      default:
        return true;
    }
  });
}

// ============================================================
// CORE: hitung SEMUA sub-value per PO sekaligus (dipakai bareng
// oleh resolver filter maupun oleh loop kalkulasi utama)
// ============================================================
async function computeAllPOMetrics() {
  // ---- total_po ----
  const allPO = await PurchaseOrder.findMany({
    select: { unique_id: true, total_price: true },
  });
  const totalPoMap = new Map(allPO.map((po) => [po.unique_id, po.total_price || 0]));

  // ---- total_harga_jual & total_harga_beli ----
  const poItems = await PurchaseOrderItemModel.findMany({
    select: { unique_id: true, order_id: true },
  });
  const poItemToPO = new Map(poItems.map((pi) => [pi.unique_id, pi.order_id]));
  const poItemIds = poItems.map((pi) => pi.unique_id);

  const hargaJualMap = new Map();
  const hargaBeliMap = new Map();
  const canvassingItemToPO = new Map();

  if (poItemIds.length > 0) {
    const sellingItems = await CanvassingItemModel.findMany({
      where: { reference: "so_item", reference_id: { in: poItemIds } },
      select: { unique_id: true, reference_id: true, unit_selling_price: true, quantity: true },
    });

    for (const item of sellingItems) {
      const poId = poItemToPO.get(item.reference_id);
      if (!poId) continue;
      hargaJualMap.set(
        poId,
        (hargaJualMap.get(poId) || 0) + (item.unit_selling_price ? item.unit_selling_price * item.quantity : 0),
      );
      canvassingItemToPO.set(item.unique_id, poId);
    }

    const canvassingItemIds = [...canvassingItemToPO.keys()];
    if (canvassingItemIds.length > 0) {
      const buyingItems = await CanvassingVendorModel.findMany({
        where: { canvassing_item_id: { in: canvassingItemIds } },
        select: { canvassing_item_id: true, unit_price: true, quantity: true },
      });

      for (const item of buyingItems) {
        const poId = canvassingItemToPO.get(item.canvassing_item_id);
        if (!poId) continue;
        hargaBeliMap.set(poId, (hargaBeliMap.get(poId) || 0) + (item.unit_price ? item.unit_price * item.quantity : 0));
      }
    }
  }

  // ---- biaya_lain_lain, total_fee, ppn_masukan, ppn_keluaran ----
  const canvassingList = await CanvassingModel.findMany({
    where: { reference: "so" },
    select: { unique_id: true, reference_id: true }, // reference_id = PO.unique_id
  });
  const canvassingToPO = new Map(canvassingList.map((c) => [c.unique_id, c.reference_id]));
  const canvassingIds = canvassingList.map((c) => c.unique_id);

  const biayaLainMap = new Map();
  const totalFeeMap = new Map();
  const ppnMasukanMap = new Map();
  const ppnKeluaranMap = new Map();

  if (canvassingIds.length > 0) {
    const adjustments = await ReferenceTransactionAdjustmentModel.findMany({
      where: { reference: "canvassing", reference_id: { in: canvassingIds } },
      include: { adjustments_transaction: true },
    });

    const getAmount = (item) => Number(item.amount) || 0;

    for (const item of adjustments) {
      const poId = canvassingToPO.get(item.reference_id);
      if (!poId) continue;

      const name = (item.adjustments_transaction?.name || "").toUpperCase();
      const isPPN = name.includes("PPN");
      const isFee = name.includes("FEE");
      const amount = getAmount(item);

      if (isPPN) {
        if (item.include === false) {
          ppnMasukanMap.set(poId, (ppnMasukanMap.get(poId) || 0) + amount);
        } else if (item.include === true) {
          ppnKeluaranMap.set(poId, (ppnKeluaranMap.get(poId) || 0) + amount);
        }
      } else if (isFee) {
        totalFeeMap.set(poId, (totalFeeMap.get(poId) || 0) + amount);
      } else {
        biayaLainMap.set(poId, (biayaLainMap.get(poId) || 0) + amount);
      }
    }
  }

  // ---- gabungkan semua ke satu Map per PO, termasuk profit ----
  const allPOIds = new Set([
    ...totalPoMap.keys(),
    ...hargaJualMap.keys(),
    ...hargaBeliMap.keys(),
    ...biayaLainMap.keys(),
    ...totalFeeMap.keys(),
    ...ppnMasukanMap.keys(),
    ...ppnKeluaranMap.keys(),
  ]);

  const metricsPerPO = new Map();
  for (const poId of allPOIds) {
    const total_po = totalPoMap.get(poId) || 0;
    const total_harga_jual = hargaJualMap.get(poId) || 0;
    const total_harga_beli = hargaBeliMap.get(poId) || 0;
    const biaya_lain_lain = biayaLainMap.get(poId) || 0;
    const total_fee = totalFeeMap.get(poId) || 0;
    const ppn_masukan = ppnMasukanMap.get(poId) || 0;
    const ppn_keluaran = ppnKeluaranMap.get(poId) || 0;
    const profit = total_harga_jual - total_harga_beli - biaya_lain_lain - total_fee - ppn_keluaran + ppn_masukan;

    metricsPerPO.set(poId, {
      total_po,
      total_harga_jual,
      total_harga_beli,
      biaya_lain_lain,
      total_fee,
      ppn_masukan,
      ppn_keluaran,
      profit,
    });
  }

  return metricsPerPO; // Map<poId, { total_po, total_harga_jual, ..., profit }>
}

// ============================================================
// Resolve computed-field filter -> array PO id yang match
// ============================================================
const COMPUTED_FIELDS = [
  "total_po",
  "total_harga_jual",
  "total_harga_beli",
  "biaya_lain_lain",
  "total_fee",
  "ppn_masukan",
  "ppn_keluaran",
  "profit",
];

// ============================================================
// UTILITAS: format filter di sistem kamu pakai {min, max}
// ============================================================
function matchMinMax(value, condition) {
  const { min, max } = condition;
  if (min !== undefined && value < min) return false;
  if (max !== undefined && value > max) return false;
  return true;
}

// ============================================================
// Resolve computed-field filter -> array PO id yang match
// ============================================================
function resolvePOIdsFromMetrics(metricsPerPO, filter, computedFieldKeys) {
  const filterKeys = Object.keys(filter).filter((k) => computedFieldKeys.includes(k));
  if (filterKeys.length === 0) return null;

  const matchedIds = [];
  for (const [poId, metrics] of metricsPerPO.entries()) {
    const isMatch = filterKeys.every((key) => matchMinMax(metrics[key], filter[key]));
    if (isMatch) matchedIds.push(poId);
  }

  return matchedIds;
}

// ============================================================
// CONTROLLER
// ============================================================
InvoiceControllers.post(`/invoice-list-report`, VerifyToken(), async (req, res) => {
  try {
    const clean = cleanObject(req.body);
    const table = "invoices";

    var { keyword, column = null, sort = null, limit = 10, offset = 1, filter = null } = clean;

    if (limit === null) {
      throw new Error("limit is required");
    } else {
      if (!+limit) throw new Error("limit is number");
    }

    column.push({ type: "out" });

    const COMPUTED_FIELDS = [
      "total_po",
      "total_harga_jual",
      "total_harga_beli",
      "biaya_lain_lain",
      "total_fee",
      "ppn_masukan",
      "ppn_keluaran",
      "profit",
    ];

    const isComputedSort = sort?.column && COMPUTED_FIELDS.includes(sort.column);
    const hasComputedFilter = filter && Object.keys(filter).some((k) => COMPUTED_FIELDS.includes(k));

    let metricsPerPO = null;

    // ---- STEP 1: resolve computed filter -> reference_id (kalau ada) ----
    if (hasComputedFilter) {
      metricsPerPO = await computeAllPOMetrics();
      const matchedPOIds = resolvePOIdsFromMetrics(metricsPerPO, filter, COMPUTED_FIELDS);

      if (matchedPOIds.length === 0) {
        const extra = { current_page: +offset, total_page: 0, total_data: 0, data: [] };
        await BaseResponse(res, 200, req.result_token, [], "berhasil", true, extra);
        return;
      }

      if (column.length === 0) {
        column.push({ reference_id: matchedPOIds });
      } else {
        column[0] = { ...column[0], reference_id: matchedPOIds };
      }
    }

    let combinedData = [];
    let totalData = 0;

    if (isComputedSort) {
      // ==========================================================
      // PATH: sort by computed field -> harus fetch SEMUA, sort
      // manual, baru slice manual buat pagination
      // ==========================================================
      const HandleSearch = await handleTableSearch(
        table,
        column,
        keyword,
        null,
        0,
        1000000, // <- ganti dari `null` ke angka besar
        filter,
        req.relation,
      );

      if (!HandleSearch) {
        await BaseResponse(res, 404, req.result_token, false, "table not found", false);
        return;
      }

      let allData = HandleSearch.data || [];

      if (!metricsPerPO) {
        metricsPerPO = await computeAllPOMetrics();
      }

      // isi computed fields ke semua row
      for (const e of allData) {
        const poId = e.data_reference?.unique_id;
        const metrics = poId ? metricsPerPO.get(poId) : null;

        e.total_po = metrics?.total_po || 0;
        e.total_harga_jual = metrics?.total_harga_jual || 0;
        e.total_harga_beli = metrics?.total_harga_beli || 0;
        e.biaya_lain_lain = metrics?.biaya_lain_lain || 0;
        e.total_fee = metrics?.total_fee || 0;
        e.ppn_masukan = metrics?.ppn_masukan || 0;
        e.ppn_keluaran = metrics?.ppn_keluaran || 0;
        e.profit = metrics?.profit || 0;

        delete e.data_reference?.purchase_order_item;
      }

      // sort manual
      const order = (sort.order || "desc").toLowerCase();
      allData.sort((a, b) => {
        const valA = a[sort.column] || 0;
        const valB = b[sort.column] || 0;
        return order === "asc" ? valA - valB : valB - valA;
      });

      totalData = allData.length;

      // pagination manual
      const skip = (+offset - 1) * +limit;
      combinedData = allData.slice(skip, skip + +limit);
    } else {
      // ==========================================================
      // PATH normal: sort di DB (kalau ada), pagination di DB
      // ==========================================================
      const skip = (+offset - 1) * +limit;

      const HandleSearch = await handleTableSearch(table, column, keyword, sort, skip, +limit, filter, req.relation);

      if (!HandleSearch) {
        await BaseResponse(res, 404, req.result_token, false, "table not found", false);
        return;
      }

      combinedData = HandleSearch.data || [];
      totalData = HandleSearch.total || 0;

      if (combinedData.length > 0) {
        if (!metricsPerPO) {
          metricsPerPO = await computeAllPOMetrics();
        }

        for (const e of combinedData) {
          const poId = e.data_reference?.unique_id;
          const metrics = poId ? metricsPerPO.get(poId) : null;

          e.total_po = metrics?.total_po || 0;
          e.total_harga_jual = metrics?.total_harga_jual || 0;
          e.total_harga_beli = metrics?.total_harga_beli || 0;
          e.biaya_lain_lain = metrics?.biaya_lain_lain || 0;
          e.total_fee = metrics?.total_fee || 0;
          e.ppn_masukan = metrics?.ppn_masukan || 0;
          e.ppn_keluaran = metrics?.ppn_keluaran || 0;
          e.profit = metrics?.profit || 0;

          delete e.data_reference?.purchase_order_item;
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
