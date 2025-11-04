import express from "express";
import ContactModel from "../models/ContactModel";
import TransactionItemsModel from "../models/finance_management/TransactionItemsModel";
import { VerifyToken } from "../libs/jwt";
import InvoicesModel from "../models/finance_management/InvoicesModel";
import { BaseResponse } from "../libs/BaseRespon";

const LaporanControllers = express.Router();

LaporanControllers.get(`/laporan-invoice`, VerifyToken(), async (req, res) => {
  try {
    const { page = 1, limit = 10, filter } = await req.query;
    const skip = (page - 1) * limit;

    const totalData = await ContactModel.count({
      where: {
        invoices: {
          some: {
            AND: [{ status: "received" }],
          },
        },
      },
    });

    const results = await ContactModel.findMany({
      where: {
        invoices: {
          some: {
            AND: [{ status: "received" }],
          },
        },
      },
      skip: parseInt(skip),
      take: parseInt(limit),
      include: {
        invoices: {
          where: {
            AND: [{ status: "received" }],
          },
        },
      },
    });

    const enrichedData = [];

    // hutang = dikurangi transaction_item yang reference idnya invoice unique_id yang type expense
    // piutang = dikurangi transaction_item yang reference idnya invoice unique_id yang type income
    for (const item of results) {
      let hutang = 0;
      let piutang = 0;
      const data = {
        contact_id: item.unique_id,
        name: item.name,
      };

      for (const invoice of item.invoices) {
        if (invoice.status !== "received") continue;

        const typeMap = {
          in: "expense", // hutang
          out: "income", // piutang
        };

        if (!typeMap[invoice.type]) continue;

        const findTransactionItem = await TransactionItemsModel.findFirst({
          where: {
            reference_id: invoice.unique_id,
            transaction: {
              type: typeMap[invoice.type],
            },
          },
          select: { amount: true },
        });

        const transaksiAmount = findTransactionItem?.amount || 0;
        const sisa = (invoice.total_amount || 0) - transaksiAmount;

        if (invoice.type === "in") hutang += sisa;
        if (invoice.type === "out") piutang += sisa;
      }

      data.hutang = hutang;
      data.piutang = piutang;

      enrichedData.push(data);
    }

    const extra = {
      current_page: parseInt(page),
      total_page: Math.ceil(totalData / limit),
      total_data: totalData,
      query: enrichedData,
    };

    await BaseResponse(res, 200, req.result_token, false, "berhasil", true, extra);
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message,
    });
  }
});

LaporanControllers.get(`/laporan-pengeluaran`, VerifyToken(), async (req, res) => {
  try {
    const { page = 1, limit = 10, filter } = await req.query;
    const skip = (page - 1) * limit;

    const totalData = await TransactionItemsModel.count({
      where: { amount: { not: null } },
    });

    const grouped = await TransactionItemsModel.groupBy({
      by: ["reference"],
      _sum: { amount: true },
      where: { amount: { not: null } },
      orderBy: { reference: "desc" },
      skip: parseInt(skip),
      take: parseInt(limit),
    });

    const results = await Promise.all(
      grouped.map(async (item) => {
        const referenceValue = item.reference ?? "other";
        const totalAmount = item._sum.amount || 0;

        // Kalau total amount = 0, details langsung array kosong
        if (totalAmount === 0) {
          return {
            reference: referenceValue,
            total_amount: totalAmount,
            details: [],
          };
        }

        const details = await TransactionItemsModel.findMany({
          where: {
            reference: item.reference,
            amount: { not: null },
          },
          select: {
            unique_id: true,
            description: true,
            quantity: true,
            price_per_unit: true,
            amount: true,
          },
        });

        return {
          reference: referenceValue,
          total_amount: totalAmount,
          details,
        };
      })
    );

    const extra = {
      current_page: parseInt(page),
      total_page: Math.ceil(totalData / limit),
      total_data: totalData,
      query: results,
    };

    await BaseResponse(res, 200, req.result_token, false, "berhasil", true, extra);
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message,
    });
  }
});

LaporanControllers.get(`/laporan-umur-piutang`, VerifyToken(), async (req, res) => {
  try {
    const now = Math.floor(Date.now() / 1000);
    const { page = 1, limit = 10 } = req.query;
    const skip = (page - 1) * limit;

    // Hitung total data untuk pagination
    const totalData = await InvoicesModel.count({
      where: {
        status: "received",
        type: { in: ["in", "out"] },
        received_date: { not: null },
      },
    });

    // Ambil semua invoice type in/out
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

    // Loop data
    for (const inv of invoices) {
      const days = Math.floor((now - inv.received_date) / 86400);
      const customerId = inv.customer_id ?? "unknown";
      const customerName = inv.customer_name ?? "-";

      // Tentukan target report (hutang = in, piutang = out)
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

      let amount = inv.total_amount || 0;

      if (days >= 0 && days <= 30) {
        target[customerId]["0"] += amount;
        targetTotal["0"] += amount;
      } else if (days > 30 && days <= 60) {
        target[customerId]["30"] += amount;
        targetTotal["30"] += amount;
      } else if (days > 60 && days <= 90) {
        target[customerId]["60"] += amount;
        targetTotal["60"] += amount;
      } else if (days > 90) {
        target[customerId]["90"] += amount;
        targetTotal["90"] += amount;
      }

      target[customerId].total += amount;

      // handle piutang dikurangi pembayaran yang sudah dibayar
      let piutang = 0;
      const typeMap = {
        in: "expense", // hutang
        out: "income", // piutang
      };

      if (!typeMap[inv.type]) continue;

      const findTransactionItem = await TransactionItemsModel.findFirst({
        where: {
          reference_id: inv.unique_id,
          transaction: {
            type: typeMap[inv.type],
          },
        },
        select: { amount: true },
      });

      const transaksiAmount = findTransactionItem?.amount || 0;
      const sisa = (inv.total_amount || 0) - transaksiAmount;

      if (inv.type === "out") piutang += sisa;
      // end handle piutang dikurangi pembayaran yang sudah dibayar

      targetTotal.total += amount - piutang;
    }

    const extra = {
      current_page: parseInt(page),
      total_page: Math.ceil(totalData / limit),
      total_data: totalData,
      query: {
        hutang: Object.values(report.hutang),
        piutang: Object.values(report.piutang),
        grand_total: grandTotal,
      },
    };

    await BaseResponse(res, 200, req.result_token, false, "berhasil", true, extra);
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message,
    });
  }
});

export default LaporanControllers;
