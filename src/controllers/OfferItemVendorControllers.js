import express from "express";
import OfferItemVendorModel from "../models/OfferItemModel";
import { ServiceOfferItemVendor } from "../services/OfferItemVendor";
import { VerifyToken } from "../libs/jwt";
import ps from "../models/PrismaModel";

const OfferItemVendorControllers = express.Router();

const model = OfferItemVendorModel;

// create
OfferItemVendorControllers.post(`/offer-item-vendor-create`, VerifyToken(), async (req, res) => {
  try {
    var data = await req.body;
    const { result_token } = await req;

    data = { ...data, created_by: result_token?.unique_id || "52c4608c2f126708211b9e0a60eaf050" };

    const offer_item_vendor = await new ServiceOfferItemVendor(data);
    const upsert = await ps.$transaction(async (tx) => {
      return await offer_item_vendor.upsert(tx);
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
OfferItemVendorControllers.get(`/offer-item-vendor-read/:uid?`, async (req, res) => {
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
    const taxs = await new ServiceOfferItemVendor(data);

    if (uid) {
      const find = await taxs.get();

      if (!find) {
        res.status(200).json({
          success: false,
          message: "data tidak ditemukan",
        });
        return;
      }

      result = find;
    } else {
      const find = await taxs.getAll();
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
OfferItemVendorControllers.put(`/offer-item-vendor-update/:uid`, async (req, res) => {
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
OfferItemVendorControllers.post(`/offer-item-vendor-delete/:uid`, async (req, res) => {
  try {
    const { uid } = await req.params;
    const taxs = await new ServiceOfferItemVendor({ unique_id: uid });

    const hapus = await taxs.delete();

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

export default OfferItemVendorControllers;
