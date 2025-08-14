import express from "express";
import InvoicesModel from "../../models/finance_management/InvoicesModel";
import { ServiceInvoices } from "../../services/finance_management/Invoices";
import { VerifyToken } from "../../libs/jwt";
import UploadFile from "../../libs/HandleUpload";
import ContactModel from "../../models/ContactModel";
import TransactionItemsModel from "../../models/finance_management/TransactionItemsModel";

const InvoiceControllers = express.Router();

const model = InvoicesModel;

// create
InvoiceControllers.post(`/invoice-create`, VerifyToken(), UploadFile.any("files"), async (req, res) => {
  try {
    var data = await req.body;
    const files = await req.files;
    const { result_token } = await req;

    data = { ...data, created_by: result_token?.unique_id || "52c4608c2f126708211b9e0a60eaf050" };
    if (files && files.length > 0) data = { ...data, files: files };

    const invoice = await new ServiceInvoices(data);
    const upsert = await invoice.upsert();

    res.status(201).json({
      success: true,
      message: "berhasil",
      data: upsert.message,
    });
  } catch (error) {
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
        res.status(200).json({
          success: false,
          message: "data tidak ditemukan",
        });
        return;
      }

      result = find;
    } else {
      const find = await invoice.getAll();
      result = find;
    }

    res.status(200).json({
      success: true,
      message: "berhasil",
      data: result,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message,
    });
  }
});

// laporan
InvoiceControllers.post(`/laporan-invoice`, VerifyToken(), async (req, res) => {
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
    for (const item of results) {
      const data = {
        contact_id: item.unique_id,
        name: item.name,
      };

      data.hutang = item.invoices.reduce((acc, invoice) => {
        return acc + (invoice.status === "received" && invoice.type === "in" ? invoice.total_amount : 0);
      }, 0);

      data.piutang = item.invoices.reduce((acc, invoice) => {
        return acc + (invoice.status === "received" && invoice.type === "out" ? invoice.total_amount : 0);
      }, 0);

      enrichedData.push(data);
    }

    res.status(200).json({
      success: true,
      current_page: parseInt(page),
      total_page: Math.ceil(totalData / limit),
      total_data: totalData,
      query: enrichedData,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message,
    });
  }
});

InvoiceControllers.post(`/laporan-pengeluaran`, VerifyToken(), async (req, res) => {
  try {
    const { page = 1, limit = 10, filter } = await req.query;
    const skip = (page - 1) * limit;

    const totalData = await TransactionItemsModel.count();

    const grouped = await TransactionItemsModel.groupBy({
      by: ["reference"],
      _sum: { amount: true },
      where: { amount: { not: null } },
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

    res.status(200).json({
      success: true,
      current_page: parseInt(page),
      total_page: Math.ceil(totalData / limit),
      total_data: totalData,
      query: results,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message,
    });
  }
});

InvoiceControllers.post(`/laporan-umur-piutang`, VerifyToken(), async (req, res) => {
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
        customer_id: true,
        customer_name: true,
        total_amount: true,
        received_date: true,
        type: true,
      },
    });

    const report = {
      hutang: {},
      piutang: {},
    };

    const grandTotal = {
      hutang: { 30: 0, 60: 0, 90: 0, total: 0 },
      piutang: { 30: 0, 60: 0, 90: 0, total: 0 },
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
          30: 0,
          60: 0,
          90: 0,
          total: 0,
        };
      }

      let amount = inv.total_amount || 0;
      if (days >= 30 && days <= 60) {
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
      targetTotal.total += amount;
    }

    res.status(200).json({
      success: true,
      current_page: parseInt(page),
      total_page: Math.ceil(totalData / limit),
      total_data: totalData,
      query: {
        hutang: Object.values(report.hutang),
        piutang: Object.values(report.piutang),
        grand_total: grandTotal,
      },
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message,
    });
  }
});

// laporan end

// delete
InvoiceControllers.post(`/invoice-delete`, VerifyToken(), async (req, res) => {
  try {
    const data = await req.body;

    for (const uid of data) {
      const invoice = await new ServiceInvoices({ unique_id: uid });

      const hapus = await invoice.delete();
    }

    res.status(200).json({
      success: true,
      message: "berhasil delete",
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message,
    });
  }
});

export default InvoiceControllers;
