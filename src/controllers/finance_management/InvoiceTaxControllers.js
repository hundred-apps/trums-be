import express from "express";
import InvoiceTaxModel from "../../models/finance_management/InvoiceTaxModel";
import { ServiceInvoiceTax } from "../../services/finance_management/InvoiceTax";
import { VerifyToken } from "../../libs/jwt";
import ps from "../../models/PrismaModel";

const InvoiceTaxControllers = express.Router();

const model = InvoiceTaxModel;

// create
InvoiceTaxControllers.post(`/invoice-tax-create`, VerifyToken(), async (req, res) => {
  try {
    var data = await req.body;
    const { result_token } = await req;

    data = { ...data, created_by: result_token?.unique_id || "52c4608c2f126708211b9e0a60eaf050" };

    const invoice_tax = await new ServiceInvoiceTax(data);
    const upsert = await ps.$transaction(async (tx) => {
      return await invoice_tax.upsert(tx);
    });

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
InvoiceTaxControllers.get(`/invoice-tax-read/:uid?`, VerifyToken(), async (req, res) => {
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
    const invoice_tax = await new ServiceInvoiceTax(data);

    if (uid) {
      const find = await invoice_tax.get();

      if (!find) {
        res.status(200).json({
          success: false,
          message: "data tidak ditemukan",
        });
        return;
      }

      result = find;
    } else {
      const find = await invoice_tax.getAll();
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

// delete
InvoiceTaxControllers.post(`/invoice-tax-delete`, VerifyToken(), async (req, res) => {
  try {
    const data = await req.body;

    for (const uid of data) {
      const invoiceTax = await new ServiceInvoiceTax({ unique_id: uid });

      const hapus = await invoiceTax.delete();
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

export default InvoiceTaxControllers;
