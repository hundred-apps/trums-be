import express from "express";
import InvoiceItemModel from "../../models/finance_management/InvoiceItemModel";
import { ServiceInvoiceItem } from "../../services/finance_management/InvoiceItem";
import ProcessSync from "../../libs/ReadSync";
import ps from "../../models/PrismaModel";

const InvoiceItemControllers = express.Router();

const model = InvoiceItemModel;

// create
InvoiceItemControllers.post(`/invoice-item-create`, async (req, res) => {
  try {
    var data = await req.body;
    const { result_token } = await req;

    data = { ...data, created_by: result_token?.unique_id || "52c4608c2f126708211b9e0a60eaf050" };

    const invoice_item = await new ServiceInvoiceItem(data);
    const upsert = await ps.$transaction(async (tx) => {
      return await invoice_item.upsert(tx);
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
InvoiceItemControllers.get(`/invoice-item-read/:uid?`, async (req, res) => {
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
    const invoice_item = await new ServiceInvoiceItem(data);

    if (uid) {
      const find = await invoice_item.get();

      if (!find) {
        res.status(200).json({
          success: false,
          message: "data tidak ditemukan",
        });
        return;
      }

      const sync = await ProcessSync("catalogue", find.catalogue_id, find.catalogue_version, find);

      result = find;
    } else {
      const find = await invoice_item.getAll();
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

// update
InvoiceItemControllers.put(`/invoice-item-update/:uid`, async (req, res) => {
  try {
    const { uid } = await req.params;
    const data = await req.body;

    const update = await model.update({
      where: {
        unique_id: uid,
      },
      data: data,
    });

    res.status(200).json({
      success: true,
      message: "berhasil update",
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message,
    });
  }
});

// delete
InvoiceItemControllers.post(`/invoice-item-delete/:uid`, async (req, res) => {
  try {
    const { uid } = await req.params;
    const invoice_item = await new ServiceInvoiceItem({ unique_id: uid });

    const hapus = await invoice_item.delete();

    if (!hapus.success) {
      return res.status(404).json({
        success: false,
        message: hapus.message,
      });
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

export default InvoiceItemControllers;
