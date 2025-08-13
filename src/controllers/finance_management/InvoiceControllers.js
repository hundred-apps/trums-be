import express from "express";
import InvoicesModel from "../../models/finance_management/InvoicesModel";
import { ServiceInvoices } from "../../services/finance_management/Invoices";
import { VerifyToken } from "../../libs/jwt";
import UploadFile from "../../libs/HandleUpload";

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
