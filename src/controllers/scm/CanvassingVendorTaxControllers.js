import express from "express";
import { ServicesCanvassingVendorTax } from "../../services/scm/CanvassingVendorTax";
import { VerifyToken } from "../../libs/jwt";
import ps from "../../models/PrismaModel";

const CanvassingVendorTaxControllers = express.Router();

// create
CanvassingVendorTaxControllers.post(`/canvassing-vendor-tax-create`, VerifyToken(), async (req, res) => {
  try {
    var data = await req.body;
    const { result_token } = await req;
    data = { ...data, created_by: result_token?.unique_id || "52c4608c2f126708211b9e0a60eaf050" };

    const canvassing_vendor_tax = new ServicesCanvassingVendorTax(data);
    const upsert = await ps.$transaction(async (tx) => {
      return await canvassing_vendor_tax.upsert(tx);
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
CanvassingVendorTaxControllers.get(`/canvassing-vendor-tax-read/:uid?`, VerifyToken(), async (req, res) => {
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

    const canvassing_vendor_tax = new ServicesCanvassingVendorTax(data);
    var result;

    if (uid) {
      const find = await canvassing_vendor_tax.get();

      if (!find) {
        res.status(404).json({
          success: false,
          message: "data tidak ditemukan",
        });
        return;
      }

      result = find;
    } else {
      const find = await canvassing_vendor_tax.getAll();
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
CanvassingVendorTaxControllers.post(`/canvassing-vendor-tax-delete`, VerifyToken(), async (req, res) => {
  try {
    const data = await req.body;

    for (const e of data) {
      const canvassing_vendor_tax = new ServicesCanvassingVendorTax({ unique_id: e });

      const hapus = await canvassing_vendor_tax.delete();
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

export default CanvassingVendorTaxControllers;
