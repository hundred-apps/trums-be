import express from "express";
import { VerifyToken } from "../../libs/jwt";
import ps from "../../models/PrismaModel";
import { ServiceCanvassingItemVendorSummery } from "../../services/scm/CanvassingItemVendorSummery";

const CanvassingItemVendorSummeryControllers = express.Router();

// create
CanvassingItemVendorSummeryControllers.post(
  `/canvassing-item-vendor-summery-create`,
  VerifyToken(),
  async (req, res) => {
    try {
      var data = await req.body;
      const { result_token } = await req;
      data = { ...data, created_by: result_token?.unique_id || "52c4608c2f126708211b9e0a60eaf050" };

      const canvassing_item_vendor_summery = new ServiceCanvassingItemVendorSummery(data);
      const upsert = await ps.$transaction(async (tx) => {
        return await canvassing_item_vendor_summery.upsert(tx);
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
  }
);

// read
CanvassingItemVendorSummeryControllers.get(
  `/canvassing-item-vendor-summery-read/:uid?`,
  VerifyToken(),
  async (req, res) => {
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

      const canvassing_item_vendor_summery = new ServiceCanvassingItemVendorSummery(data);
      var result;

      if (uid) {
        const find = await canvassing_item_vendor_summery.get();

        if (!find) {
          res.status(404).json({
            success: false,
            message: "data tidak ditemukan",
          });
          return;
        }

        result = find;
      } else {
        const find = await canvassing_item_vendor_summery.getAll();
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
  }
);

// delete
CanvassingItemVendorSummeryControllers.post(
  `/canvassing-item-vendor-summery-delete`,
  VerifyToken(),
  async (req, res) => {
    try {
      const data = await req.body;

      for (const e of data) {
        const canvassing_item_vendor_summery = new ServiceCanvassingItemVendorSummery({ unique_id: e });

        const hapus = await canvassing_item_vendor_summery.delete();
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
  }
);

export default CanvassingItemVendorSummeryControllers;
