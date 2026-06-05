import express from "express";
import ContactModel from "../models/ContactModel";
import TransactionItemsModel from "../models/finance_management/TransactionItemsModel";
import { VerifyToken } from "../libs/jwt";
import InvoicesModel from "../models/finance_management/InvoicesModel";
import { BaseResponse } from "../libs/BaseRespon";
import cleanObject from "../libs/CleanObject";
import TransactionsModel from "../models/finance_management/TransactionsModel";
import PurchaseOrder from "../models/PurchaseOrderModel";
import { isValidUnixTimestamp } from "../helper/HelperLaporan";

const LaporanControllers = express.Router();

LaporanControllers.post(`/laporan-invoice`, VerifyToken(), async (req, res) => {
  try {
    const {
      contacts_id,
      start_date,
      end_date,
      page = 1,
      limit = 10,
      sort,
      hutang_min,
      hutang_max,
      piutang_min,
      piutang_max,
    } = await cleanObject(req.body);

    const skip = (page - 1) * limit;

    const invoiceWhere = {
      status: "received",
      ...(start_date && { invoice_date: { gte: +start_date } }),
    };

    if (end_date) {
      invoiceWhere.invoice_date = { ...invoiceWhere.invoice_date, lte: +end_date };
    }

    const where = {
      invoices: {
        some: invoiceWhere,
      },
      ...(contacts_id?.length && {
        unique_id: { in: contacts_id },
      }),
    };

    const orderBy = sort?.column === "name" ? { name: sort.order?.toLowerCase() ?? "desc" } : undefined;

    const totalData = await ContactModel.count({ where });

    const results = await ContactModel.findMany({
      where,
      skip: parseInt(skip),
      take: parseInt(limit),
      orderBy,
      include: {
        invoices: {
          where: invoiceWhere,
        },
      },
    });

    const invoiceIds = results.flatMap((c) => c.invoices.map((i) => i.unique_id));

    let transaksiMap = {};

    if (invoiceIds.length) {
      const transactionItems = await TransactionItemsModel.findMany({
        where: {
          reference_id: {
            in: invoiceIds,
          },
        },
        select: {
          reference_id: true,
          amount: true,
        },
      });

      for (const t of transactionItems) {
        if (!transaksiMap[t.reference_id]) {
          transaksiMap[t.reference_id] = [];
        }

        transaksiMap[t.reference_id].push(t);
      }
    }

    let enrichedData = [];

    for (const item of results) {
      let hutang = 0;
      let piutang = 0;

      for (const invoice of item.invoices) {
        const transaksi = transaksiMap[invoice.unique_id] || [];

        const transaksiAmount = transaksi.reduce((sum, t) => {
          return sum + (t.amount || 0);
        }, 0);

        const sisa = (invoice.total_amount || 0) - transaksiAmount;

        if (invoice.type === "in") hutang += sisa;
        if (invoice.type === "out") piutang += sisa;
      }

      enrichedData.push({
        contact_id: item.unique_id,
        name: item.name,
        hutang,
        piutang,
      });
    }

    // FILTER RANGE HUTANG
    if (hutang_min !== undefined) {
      enrichedData = enrichedData.filter((x) => x.hutang >= hutang_min);
    }

    if (hutang_max !== undefined) {
      enrichedData = enrichedData.filter((x) => x.hutang <= hutang_max);
    }

    // FILTER RANGE PIUTANG
    if (piutang_min !== undefined) {
      enrichedData = enrichedData.filter((x) => x.piutang >= piutang_min);
    }

    if (piutang_max !== undefined) {
      enrichedData = enrichedData.filter((x) => x.piutang <= piutang_max);
    }

    // SORTING
    if (sort?.column === "hutang") {
      enrichedData.sort((a, b) => (sort.order === "asc" ? a.hutang - b.hutang : b.hutang - a.hutang));
    }

    if (sort?.column === "piutang") {
      enrichedData.sort((a, b) => (sort.order === "asc" ? a.piutang - b.piutang : b.piutang - a.piutang));
    }

    const extra = {
      current_page: parseInt(page),
      total_page: Math.ceil(totalData / limit),
      total_data: totalData,
    };

    await BaseResponse(res, 200, req.result_token, enrichedData, "berhasil", true, extra);
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message,
    });
  }
});

// LaporanControllers.post(`/laporan-pengeluaran`, VerifyToken(), async (req, res) => {
//   try {
//     const { page = 1, limit = 10, filter } = await req.query;
//     const skip = (page - 1) * limit;

//     const totalData = await TransactionItemsModel.count({
//       where: { amount: { not: null } },
//     });

//     const grouped = await TransactionItemsModel.groupBy({
//       by: ["reference"],
//       _sum: { amount: true },
//       where: { amount: { not: null } },
//       orderBy: { reference: "desc" },
//       skip: parseInt(skip),
//       take: parseInt(limit),
//     });

//     const results = await Promise.all(
//       grouped.map(async (item) => {
//         const referenceValue = item.reference ?? "other";
//         const totalAmount = item._sum.amount || 0;

//         // Kalau total amount = 0, details langsung array kosong
//         if (totalAmount === 0) {
//           return {
//             reference: referenceValue,
//             total_amount: totalAmount,
//             details: [],
//           };
//         }

//         const details = await TransactionItemsModel.findMany({
//           where: {
//             reference: item.reference,
//             amount: { not: null },
//           },
//           select: {
//             unique_id: true,
//             description: true,
//             quantity: true,
//             price_per_unit: true,
//             amount: true,
//           },
//         });

//         return {
//           reference: referenceValue,
//           total_amount: totalAmount,
//           details,
//         };
//       }),
//     );

//     const extra = {
//       current_page: parseInt(page),
//       total_page: Math.ceil(totalData / limit),
//       total_data: totalData,
//       query: results,
//     };

//     await BaseResponse(res, 200, req.result_token, false, "berhasil", true, extra);
//   } catch (error) {
//     res.status(500).json({
//       success: false,
//       error: error.message,
//     });
//   }
// });

LaporanControllers.post(`/laporan-pengeluaran`, VerifyToken(), async (req, res) => {
  try {
    const { start_date, end_date } = req.body;

    var dateFilter = {
      ...(start_date && { date: { gte: +start_date } }),
    };

    if (end_date) {
      dateFilter.date = { ...dateFilter.date, lte: +end_date };
    }

    const findTransaction = await TransactionsModel.findMany({
      where: dateFilter,
      select: {
        amount: true,
        type: true,
        date: true,
      },
    });

    const reportByMonth = {};

    for (const trx of findTransaction) {
      if (!isValidUnixTimestamp(trx.date)) continue;

      const dateObj = new Date(trx.date * 1000);
      const monthKey = `${dateObj.getFullYear()}-${String(dateObj.getMonth() + 1).padStart(2, "0")}`;

      if (!reportByMonth[monthKey]) {
        reportByMonth[monthKey] = { income: 0, expense: 0, saldo: 0 };
      }

      if (trx.type === "income") reportByMonth[monthKey].income += trx.amount;
      if (trx.type === "expense") reportByMonth[monthKey].expense += trx.amount;
    }

    // Hitung running balance (akumulasi saldo dari bulan-bulan sebelumnya)
    let runningBalance = 0;
    const query = Object.keys(reportByMonth)
      .sort()
      .map((monthKey) => {
        const { income, expense } = reportByMonth[monthKey];
        const profit_loss = income - expense; // positif = profit, negatif = loss
        runningBalance += profit_loss;
        return {
          month: monthKey,
          income,
          expense,
          profit_loss,
          saldo: runningBalance,
        };
      });

    await BaseResponse(res, 200, req.result_token, query, "berhasil", true);
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

LaporanControllers.post(`/laporan-umur-piutang`, VerifyToken(), async (req, res) => {
  try {
    const now = Math.floor(Date.now() / 1000);
    const { page = 1, limit = 10 } = req.query;
    const { sort } = req.body;
    const skip = (page - 1) * limit;

    // Validasi sort
    const validColumns = ["0", "30", "60", "90", "total"];
    const validOrders = ["asc", "desc"];
    const sortColumn = validColumns.includes(sort?.column) ? sort.column : null;
    const sortOrder = validOrders.includes(sort?.order) ? sort.order : "asc";

    const totalData = await InvoicesModel.count({
      where: {
        status: "received",
        type: { in: ["in", "out"] },
        received_date: { not: null },
      },
    });

    const invoices = await InvoicesModel.findMany({
      where: {
        status: "received",
        type: { in: ["in", "out"] },
        received_date: { not: null },
      },
      select: {
        unique_id: true,
        customer_id: true,
        customer_name: true,
        total_amount: true,
        received_date: true,
        type: true,
        status: true,
      },
      skip: parseInt(skip),
      take: parseInt(limit),
    });

    const report = {
      hutang: {},
      piutang: {},
    };

    const grandTotal = {
      hutang: { 0: 0, 30: 0, 60: 0, 90: 0, total: 0 },
      piutang: { 0: 0, 30: 0, 60: 0, 90: 0, total: 0 },
    };

    for (const inv of invoices) {
      const days = Math.floor((now - inv.received_date) / 86400);
      const customerId = inv.customer_id ?? "unknown";
      const customerName = inv.customer_name ?? "-";

      const target = inv.type === "in" ? report.hutang : report.piutang;
      const targetTotal = inv.type === "in" ? grandTotal.hutang : grandTotal.piutang;

      if (!target[customerId]) {
        target[customerId] = {
          customer_id: customerId,
          customer_name: customerName,
          0: 0,
          30: 0,
          60: 0,
          90: 0,
          total: 0,
        };
      }

      // Hitung sisa (amount yang belum dibayar) untuk semua tipe
      const typeMap = { in: "expense", out: "income" };

      let effectiveAmount = inv.total_amount || 0; // default: pakai full amount

      if (typeMap[inv.type]) {
        const findTransactionItem = await TransactionItemsModel.findFirst({
          where: {
            reference_id: inv.unique_id,
            transaction: { type: typeMap[inv.type] },
          },
          select: { amount: true },
        });

        const transaksiAmount = findTransactionItem?.amount || 0;
        effectiveAmount = (inv.total_amount || 0) - transaksiAmount; // sisa belum bayar
      }

      // Gunakan effectiveAmount secara konsisten untuk bucket DAN total
      if (days >= 0 && days <= 30) {
        target[customerId]["0"] += effectiveAmount;
        targetTotal["0"] += effectiveAmount;
      } else if (days > 30 && days <= 60) {
        target[customerId]["30"] += effectiveAmount;
        targetTotal["30"] += effectiveAmount;
      } else if (days > 60 && days <= 90) {
        target[customerId]["60"] += effectiveAmount;
        targetTotal["60"] += effectiveAmount;
      } else if (days > 90) {
        target[customerId]["90"] += effectiveAmount;
        targetTotal["90"] += effectiveAmount;
      }

      target[customerId].total += effectiveAmount;
      targetTotal.total += effectiveAmount;
    }

    // Fungsi sort array by column
    const sortArray = (arr) => {
      if (!sortColumn) return arr;
      return arr.sort((a, b) => {
        const valA = a[sortColumn] ?? 0;
        const valB = b[sortColumn] ?? 0;
        return sortOrder === "asc" ? valA - valB : valB - valA;
      });
    };

    const extra = {
      current_page: parseInt(page),
      total_page: Math.ceil(totalData / limit),
      total_data: totalData,
    };

    const query = {
      hutang: sortArray(Object.values(report.hutang)),
      piutang: sortArray(Object.values(report.piutang)),
      grand_total: grandTotal,
    };

    await BaseResponse(res, 200, req.result_token, query, "berhasil", true, extra);
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

LaporanControllers.post(`/laporan-umur-piutang-bulanan`, VerifyToken(), async (req, res) => {
  try {
    const { start_date, end_date } = await cleanObject(req.body);

    const isValidUnixTimestamp = (ts) => {
      if (!ts) return false;
      const str = String(Math.floor(ts));
      return str.length === 10 && !isNaN(ts) && ts > 0;
    };

    var monthFilter = {};

    if (start_date) {
      monthFilter.received_date = { gte: parseInt(start_date) };
    }

    if (end_date) {
      monthFilter.received_date = { ...monthFilter.received_date, lte: parseInt(end_date) };
    }

    const invoices = await InvoicesModel.findMany({
      where: {
        status: "received",
        type: { in: ["in", "out"] },
        ...monthFilter,
      },
      select: {
        unique_id: true,
        total_amount: true,
        received_date: true,
        type: true,
      },
    });

    const reportByMonth = {};

    for (const inv of invoices) {
      if (!isValidUnixTimestamp(inv.received_date)) continue; // skip jika tidak valid

      const dateObj = new Date(inv.received_date * 1000);
      const monthKey = `${dateObj.getFullYear()}-${String(dateObj.getMonth() + 1).padStart(2, "0")}`;

      if (!reportByMonth[monthKey]) {
        reportByMonth[monthKey] = { hutang: 0, piutang: 0 };
      }

      const amount = inv.total_amount || 0;

      const findTransactionItem = await TransactionItemsModel.findFirst({
        where: {
          reference_id: inv.unique_id,
        },
        select: { amount: true },
      });

      const transaksiAmount = findTransactionItem?.amount || 0;
      const sisa = amount - transaksiAmount;

      if (inv.type === "in") {
        reportByMonth[monthKey].hutang += sisa;
      } else if (inv.type === "out") {
        reportByMonth[monthKey].piutang += sisa;
      }
    }

    const query = Object.keys(reportByMonth)
      .sort()
      .map((monthKey) => ({
        month: monthKey,
        hutang: reportByMonth[monthKey].hutang,
        piutang: reportByMonth[monthKey].piutang,
      }));

    await BaseResponse(res, 200, req.result_token, query, "berhasil", true);
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// LAPORAN PERNJUALAN
LaporanControllers.post(`/laporan-penjualan`, VerifyToken(), async (req, res) => {
  try {
    const { start_date, end_date } = await cleanObject(req.body);

    let where = {
      type: "so",
      ...(start_date && { date: { gte: +start_date } }),
    };

    if (end_date) {
      where.date = { ...where.date, lte: +end_date };
    }

    const findPo = await PurchaseOrder.findMany({
      where,
      include: {
        purchase_order_item: {
          select: {
            order_id: true,
            total_price: true,
            quantity: true,
          },
        },
      },
    });

    let total_penjualan = 0;
    let total_barang = 0;
    const customerSet = new Set(); // untuk unique vendor_name

    for (const item of findPo) {
      if (!(await isValidUnixTimestamp(item.date))) continue;

      // hitung customer dari vendor_name
      if (item.vendor_name) {
        customerSet.add(item.vendor_name);
      }

      total_penjualan += item.total_price;

      // total barang & penjualan
      for (const poItem of item.purchase_order_item) {
        total_barang += poItem.quantity;
      }
    }

    const result = {
      total_penjualan,
      total_customer: customerSet.size,
      total_barang,
    };

    await BaseResponse(res, 200, req.result_token, result, "berhasil", true);
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

LaporanControllers.post(`/laporan-penjualan-bulanan`, VerifyToken(), async (req, res) => {
  try {
    const { start_date, end_date, sort } = await cleanObject(req.body);

    var where = {
      type: "so",
      ...(start_date && { date: { gte: +start_date } }),
    };

    if (end_date) {
      where.date = { ...where.date, lte: +end_date };
    }

    const findPo = await PurchaseOrder.findMany({
      where,
      include: {
        purchase_order_item: true,
      },
    });

    // Group by month
    const grouped = {};
    for (const item of findPo) {
      if (!(await isValidUnixTimestamp(item.date))) continue;

      const d = new Date(item.date * 1000);
      const key = `${d.getFullYear()}-${d.getMonth() + 1}`;

      if (!grouped[key]) grouped[key] = { total: 0, transaction: 0 };
      grouped[key].total += item.total_price;
      grouped[key].transaction += item.purchase_order_item.length;
    }

    const result = Object.entries(grouped)
      .map(([month, data]) => ({
        month,
        total: data.total,
        transaction: data.transaction,
        avg_order: data.transaction > 0 ? Math.round(data.total / data.transaction) : 0,
      }))
      .sort((a, b) => {
        const column = sort?.column || "total";
        const order = sort?.order || "desc";

        if (typeof a[column] === "string") {
          return order === "asc" ? a[column].localeCompare(b[column]) : b[column].localeCompare(a[column]);
        }

        return order === "asc" ? a[column] - b[column] : b[column] - a[column];
      });

    await BaseResponse(res, 200, req.result_token, result, "berhasil", true);
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

LaporanControllers.post(`/laporan-penjualan-customer`, VerifyToken(), async (req, res) => {
  try {
    const { start_date, end_date, sort } = await cleanObject(req.body);

    var where = {
      type: "so",
      ...(start_date && { date: { gte: +start_date } }),
    };

    if (end_date) {
      where.date = { ...where.date, lte: +end_date };
    }

    const findPo = await PurchaseOrder.findMany({
      where,
      include: {
        purchase_order_item: true,
      },
    });

    // Group by vendor_name
    const grouped = {};
    for (const item of findPo) {
      if (!(await isValidUnixTimestamp(item.date))) continue;
      const key = item.vendor_name;
      if (!grouped[key]) grouped[key] = { total: 0, transaction: 0 };

      grouped[key].total += item.total_price;
      grouped[key].transaction += item.purchase_order_item.length;
    }

    const result = Object.entries(grouped)
      .map(([contact, data]) => ({
        contact,
        total: data.total,
        transaction: data.transaction,
        avg_order: data.transaction > 0 ? Math.round(data.total / data.transaction) : 0,
      }))
      .sort((a, b) => {
        const column = sort?.column || "total";
        const order = sort?.order || "desc";

        if (typeof a[column] === "string") {
          return order === "asc" ? a[column].localeCompare(b[column]) : b[column].localeCompare(a[column]);
        }

        return order === "asc" ? a[column] - b[column] : b[column] - a[column];
      });

    await BaseResponse(res, 200, req.result_token, result, "berhasil", true);
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

LaporanControllers.post(`/laporan-penjualan-barang`, VerifyToken(), async (req, res) => {
  try {
    const { start_date, end_date, sort } = await cleanObject(req.body);

    var where = {
      type: "so",
      ...(start_date && { date: { gte: +start_date } }),
    };

    if (end_date) {
      where.date = { ...where.date, lte: +end_date };
    }

    const findPo = await PurchaseOrder.findMany({
      where,
      include: {
        purchase_order_item: {
          select: {
            catalogue_name: true,
            total_price: true,
            quantity: true,
          },
        },
      },
    });

    // Group by catalogue_name
    const grouped = {};

    for (const item of findPo) {
      if (!(await isValidUnixTimestamp(item.date))) continue;

      for (const poItem of item.purchase_order_item) {
        const key = poItem.catalogue_name;
        if (!grouped[key]) grouped[key] = { total: 0, qty: 0 };
        grouped[key].total += poItem.total_price;
        grouped[key].qty += poItem.quantity;
      }
    }

    const result = Object.entries(grouped)
      .map(([catalogue, data]) => ({
        catalogue,
        total: data.total,
        quantity: data.qty,
      }))
      .sort((a, b) => {
        const column = sort?.column || "total";
        const order = sort?.order || "desc";

        if (typeof a[column] === "string") {
          return order === "asc" ? a[column].localeCompare(b[column]) : b[column].localeCompare(a[column]);
        }

        return order === "asc" ? a[column] - b[column] : b[column] - a[column];
      });

    await BaseResponse(res, 200, req.result_token, result, "berhasil", true);
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

export default LaporanControllers;
