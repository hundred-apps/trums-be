import express from "express";
import { ServicesCanvassingVendor } from "../../services/scm/CanvassingVendor";
import { VerifyToken } from "../../libs/jwt";
import ps from "../../models/PrismaModel";
import { BaseResponse } from "../../libs/BaseRespon";
import UploadFile from "../../libs/HandleUpload";
import { HelperDelete } from "../../helper/HelperDelete";
import CanvassingVendorModel from "../../models/scm/CanvassingVendorModel";
import PriceTagItemModel from "../../models/PriceTagItemModel";
import PurchaseOrderItemModel from "../../models/PurchaseOrderItemModel";
import PurchaseOrder from "../../models/PurchaseOrderModel";
import InquiriesModel from "../../models/inventory_management/InquiriesModel";
import ItemRequestModel from "../../models/ItemRequestModel";
import ItemRequestTrailModel from "../../models/ItemRequestTrailModel";
import PurchaseRequestModel from "../../models/scm/PurchaseRequestModel";

const CanvassingVendorControllers = express.Router();

// create
CanvassingVendorControllers.post(
  `/canvassing-vendor-create`,
  UploadFile.any("files"),
  VerifyToken(),
  async (req, res) => {
    const files = req.files || [];

    let savedFiles = files;
    try {
      var data = await req.body;

      const { result_token } = await req;
      data = { ...data, created_by: result_token?.unique_id || "52c4608c2f126708211b9e0a60eaf050" };

      const rootFiles = []; // files[i]
      // const itemFiles = []; // files[i]
      for (const f of files) {
        let m;

        if (f.fieldname === "files") {
          rootFiles.push(f);
          continue;
        }

        m = f.fieldname.match(/^files\[(\d+)\]$/);
        if (m) {
          rootFiles.push(f);
          continue;
        }

        // ✅ inspection_item[i][files]
        // m = f.fieldname.match(/^inspection_item\[(\d+)\]\[files\]$/);
        // if (m) {
        //   (itemFiles[m[1]] ??= []).push(f);

        //   continue;
        // }
      }

      data.files = rootFiles;

      const CanvassingVendor = new ServicesCanvassingVendor(data);
      const upsert = await ps.$transaction(async (tx) => {
        return await CanvassingVendor.upsert(tx);
      });

      await BaseResponse(res, 201, req.result_token, upsert.message);
    } catch (error) {
      if (savedFiles && savedFiles?.length >= 1) {
        for (const filePath of savedFiles) {
          await DeleteFiles(filePath.filename);
        }
      }

      res.status(500).json({
        success: false,
        message: error.message,
      });
    }
  },
);

// read
CanvassingVendorControllers.get(`/canvassing-vendor-read/:uid?`, VerifyToken(), async (req, res) => {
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

    const CanvassingVendor = new ServicesCanvassingVendor(data);
    var result;

    if (uid) {
      const find = await CanvassingVendor.get();

      if (!find) {
        await BaseResponse(res, 404, req.result_token, result, false);

        return;
      }

      result = find;
    } else {
      const find = await CanvassingVendor.getAll();
      result = find;
    }

    await BaseResponse(res, 200, req.result_token, result);
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
});

// update many status
CanvassingVendorControllers.put(`/canvassing-vendor-update-status`, VerifyToken(), async (req, res) => {
  try {
    var data = await req.body;
    const { result_token } = await req;

    let result = [];
    for (const element of data.unique_id) {
      const DataUpdate = {
        unique_id: element,
        status: data.status,
        created_by: result_token?.unique_id,
      };

      const CanvassingVendor = new ServicesCanvassingVendor(DataUpdate);
      const upsert = await ps.$transaction(async (tx) => {
        return await CanvassingVendor.upsert(tx);
      });

      if (upsert.success) result.push(upsert.message);
    }

    await BaseResponse(res, 201, req.result_token, result, "berhasil");
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
});

CanvassingVendorControllers.get(`/item-vendor`, VerifyToken(), async (req, res) => {
  try {
    // canvassing vendor
    const canvassingVendor = await CanvassingVendorModel.findMany({
      include: {
        vendor: true,
        canvassing_item: true,
      },
    });

    const groupedVendor = {};

    for (const item of canvassingVendor) {
      if (item.canvassing_item) {
        // pricetag item manual relation
        const pricetagItem = await PriceTagItemModel.findFirst({
          where: {
            reference: "canvassing_item",
            reference_id: item.canvassing_item.unique_id,
          },
          include: {
            catalogue: true,
          },
        });

        // purchase order item
        const poItem = await PurchaseOrderItemModel.findFirst({
          where: {
            pricetag_item_id: pricetagItem?.unique_id,
          },
        });

        // purchase order
        const po = poItem
          ? await PurchaseOrder.findFirst({
              where: {
                unique_id: poItem.order_id,
              },
            })
          : null;

        // inquiry
        const inquiry = po
          ? await InquiriesModel.findFirst({
              where: {
                reference: "so",
                reference_id: po.unique_id,
              },
            })
          : null;

        // item request
        const itemRequest = inquiry
          ? await ItemRequestModel.findFirst({
              where: {
                inquiry_id: inquiry.unique_id,
              },
            })
          : null;

        // item request trail
        const itemRequestTrail = itemRequest
          ? await ItemRequestTrailModel.findFirst({
              where: {
                item_request_id: itemRequest.unique_id,
                reference: "pr",
              },
            })
          : null;

        // purchase request
        const pr = itemRequestTrail
          ? await PurchaseRequestModel.findFirst({
              where: {
                unique_id: itemRequestTrail.reference_id,
              },
            })
          : null;

        const vendorName = item.vendor?.name || "Unknown Vendor";

        // buat group vendor kalau belum ada
        if (!groupedVendor[vendorName]) {
          groupedVendor[vendorName] = {
            vendor: vendorName,
            item: [],
          };
        }

        // push item ke vendor yang sama
        if (pr) {
          groupedVendor[vendorName].item.push({
            // catalogue_name: pricetagItem?.catalogue?.name || null,
            po_unique_code: po?.unique_code || null,
            quantity: item.quantity,
            pr_id: pr?.unique_id || null,
            unique_code: pr?.unique_code || null,
          });
        }
      }
    }

    // ubah object jadi array + hanya yang punya item
    const result = Object.values(groupedVendor).filter((v) => v.item.length > 0);

    await BaseResponse(res, 200, req.result_token, result);
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
});

// delete
CanvassingVendorControllers.post(`/canvassing-vendor-delete`, VerifyToken(), async (req, res) => {
  try {
    var data = await req.body;
    const { result_token } = await req;

    const upsert = await ps.$transaction(async (tx) => {
      for (const e of data) {
        const hapusData = { unique_id: e, created_by: result_token?.unique_id };
        const hapus = await HelperDelete(tx, "canvassing_vendor", hapusData, true);
      }
    });

    await BaseResponse(res, 201, req.result_token, false, "berhasil delete");
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
});

export default CanvassingVendorControllers;
