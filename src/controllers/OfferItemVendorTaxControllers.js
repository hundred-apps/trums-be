import express from "express";
import { VerifyToken } from "../libs/jwt";
import ps from "../models/PrismaModel";
import { ServiceOfferItemVendorTax } from "../services/OfferItemVendorTax";

const OfferItemVendorTaxControllers = express.Router();

// create
OfferItemVendorTaxControllers.post(`/offer-item-vendor-tax-create`, VerifyToken(), async (req, res) => {
  try {
    var data = await req.body;
    const { result_token } = await req;

    data = { ...data, created_by: result_token?.unique_id || "52c4608c2f126708211b9e0a60eaf050" };

    const offer_item_vendor_tax = await new ServiceOfferItemVendorTax(data);
    const upsert = await ps.$transaction(async (tx) => {
      return await offer_item_vendor_tax.upsert(tx);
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
OfferItemVendorTaxControllers.get(`/offer-item-vendor-tax-read/:uid?`, async (req, res) => {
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
    const OfferItemVendorTax = await new ServiceOfferItemVendorTax(data);

    if (uid) {
      const find = await OfferItemVendorTax.get();

      if (!find) {
        res.status(200).json({
          success: false,
          message: "data tidak ditemukan",
        });
        return;
      }

      result = find;
    } else {
      const find = await OfferItemVendorTax.getAll();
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
OfferItemVendorTaxControllers.post(`/offer-item-vendor-tax-delete`, async (req, res) => {
  try {
    const data = await req.body;

    for (const uid of data) {
      const OfferItemVendorTax = await new ServiceOfferItemVendorTax({ unique_id: uid });

      const hapus = await OfferItemVendorTax.delete();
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

export default OfferItemVendorTaxControllers;
