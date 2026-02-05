import express from "express";
import { VerifyToken } from "../libs/jwt";
import ps from "../models/PrismaModel";
import { ServiceOfferItemVendorTax } from "../services/OfferItemVendorTax";
import { BaseResponse } from "../libs/BaseRespon";
import { HelperDelete } from "../helper/HelperDelete";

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

    await BaseResponse(res, 201, req.result_token, upsert.message);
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
        return await BaseResponse(res, 404, req.result_token, result, "data tidak ditemukan", false);

        return;
      }

      result = find;
    } else {
      const find = await OfferItemVendorTax.getAll();
      result = find;
    }

    await BaseResponse(res, 200, req.result_token, result);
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
    var data = await req.body;
    const { result_token } = await req;

    const upsert = await ps.$transaction(async (tx) => {
      for (const e of data) {
        const hapusData = { unique_id: e, created_by: result_token?.unique_id };
        const hapus = await HelperDelete(tx, "offers_item_vendor_tax", hapusData);
      }
    });

    await BaseResponse(res, 201, req.result_token, false, "berhasil delete");
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message,
    });
  }
});

export default OfferItemVendorTaxControllers;
