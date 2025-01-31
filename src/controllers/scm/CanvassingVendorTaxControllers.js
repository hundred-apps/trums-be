import express from "express";
import { GenerateString } from "../../libs/HandleGenerate";
import { ServicesCanvassingVendorTax } from "../../services/scm/CanvassingVendorTax";

const CanvassingVendorTaxControllers = express.Router();

// create
CanvassingVendorTaxControllers.post(`/canvassing-vendor-tax-create`, async (req, res) => {
  try {
    var data = await req.body;
    const { result_token } = await req;
    data = { ...data, created_by: result_token?.unique_id || "6e4de569e4c7e869ea3a9c9de128148a" };

    if (!data.unique_id) {
      const generateId = await GenerateString();
      data = { ...data, unique_id: generateId };
    }

    const canvassing_vendor_tax = new ServicesCanvassingVendorTax(data);

    const upsert = await canvassing_vendor_tax.upsert();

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
CanvassingVendorTaxControllers.get(`/canvassing-vendor-tax-read/:uid?`, async (req, res) => {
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

// update
CanvassingVendorTaxControllers.put(`/canvassing-vendor-tax-update/:uid`, async (req, res) => {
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
      message: error.message,
    });
  }
});

// delete
CanvassingVendorTaxControllers.delete(`/canvassing-vendor-tax-delete/:uid`, async (req, res) => {
  try {
    const { uid } = await req.params;

    const canvassing_vendor_tax = new ServicesCanvassingVendorTax({ unique_id: uid });

    const hapus = await canvassing_vendor_tax.delete();

    if (!hapus.success) {
      res.status(404).json({
        success: false,
        message: "data tidak ditemukan",
      });
      return;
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
