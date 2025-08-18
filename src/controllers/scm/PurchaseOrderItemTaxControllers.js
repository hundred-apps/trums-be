import express from "express";
import { ServicesPurchaseOrderItemTaxs } from "../../services/scm/PurchaseOrderItemTax";
import { VerifyToken } from "../../libs/jwt";
import ps from "../../models/PrismaModel";

const PurchaseOrderItemTaxControllers = express.Router();

// create
PurchaseOrderItemTaxControllers.post(`/po-item-tax-create`, VerifyToken(), async (req, res) => {
  try {
    var data = await req.body;
    const { result_token } = await req;
    data = { ...data, created_by: result_token?.unique_id || "52c4608c2f126708211b9e0a60eaf050" };

    const po_item_tax = new ServicesPurchaseOrderItemTaxs(data);
    const upsert = await ps.$transaction(async (tx) => {
      return await po_item_tax.upsert(tx);
    });

    res.status(201).json({
      success: true,
      message: "berhasil",
      data: upsert.message,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
});

// read
PurchaseOrderItemTaxControllers.get(`/po-item-tax-read/:uid?`, VerifyToken(), async (req, res) => {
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

    const po_item_tax = new ServicesPurchaseOrderItemTaxs(data);
    var result;

    if (uid) {
      const find = await po_item_tax.get();

      if (!find) {
        res.status(404).json({
          success: false,
          message: "data tidak ditemukan",
        });
        return;
      }

      result = find;
    } else {
      const find = await po_item_tax.getAll();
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
      message: error.message,
    });
  }
});

// delete
PurchaseOrderItemTaxControllers.post(`/po-item-tax-delete`, VerifyToken(), async (req, res) => {
  try {
    const data = await req.body;

    for (const uid of data) {
      const po_item_tax = new ServicesPurchaseOrderItemTaxs({ unique_id: uid });
      const hapus = await po_item_tax.delete();
    }

    res.status(200).json({
      success: true,
      message: "berhasil delete",
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
});

export default PurchaseOrderItemTaxControllers;
