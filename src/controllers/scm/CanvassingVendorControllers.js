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
import { DeleteFiles } from "../../libs/DeleteFiles";
import { GetInquirySource } from "../../helper/HelperCanvassing";
import { syncCanvassingItemByUniqueId, syncToElastic } from "../../helper/SycnElasticSearch";
import { HelperAttachImages } from "../../helper/HelperFiles";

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

      (async () => {
        try {
          if (upsert.success && upsert.action !== "delete") {
            if (upsert.message?.canvassing_item?.canvassing) {
              await GetInquirySource(upsert.message.canvassing_item.canvassing);
            }

            await HelperAttachImages(upsert.message, "canvassing_vendor");

            await syncToElastic("canvassing_vendor", upsert.action || "update", upsert.message);
          }

          if (upsert.message?.canvassing_item_id) {
            await syncCanvassingItemByUniqueId(upsert.message.canvassing_item_id);
          }
        } catch (err) {
          console.error("[ES Sync] canvassing-vendor-create error:", err.message);
        }
      })();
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
        await BaseResponse(res, 404, req.result_token, null, false);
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

    (async () => {
      try {
        const itemIds = new Set();

        for (const item of result) {
          if (item?.canvassing_item?.canvassing) {
            await GetInquirySource(item.canvassing_item.canvassing);
          }

          await HelperAttachImages(item, "canvassing_vendor");

          await syncToElastic("canvassing_vendor", "update", item);

          if (item?.canvassing_item_id) {
            itemIds.add(item.canvassing_item_id);
          }
        }

        for (const itemId of itemIds) {
          await syncCanvassingItemByUniqueId(itemId);
        }
      } catch (err) {
        console.error("[ES Sync] canvassing-vendor-update-status error:", err.message);
      }
    })();
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
});

// item vendor
// CanvassingVendorControllers.get(`/item-vendor`, VerifyToken(), async (req, res) => {
//   try {
//     // canvassing vendor
//     const canvassingVendor = await CanvassingVendorModel.findMany({
//       include: {
//         vendor: true,
//         canvassing_item: true,
//       },
//     });

//     const groupedVendor = {};

//     for (const item of canvassingVendor) {
//       if (item.canvassing_item) {
//         // pricetag item manual relation
//         const pricetagItem = await PriceTagItemModel.findFirst({
//           where: {
//             reference: "canvassing_item",
//             reference_id: item.canvassing_item.unique_id,
//           },
//           include: {
//              catalogue:{
//  include:{
//   brand:{
//     select:{
//       name:true
//     }
//   }
//  }
// }
//           },
//         });

//         // purchase order item bisa include po dari sini
//         const poItem = await PurchaseOrderItemModel.findFirst({
//           where: {
//             pricetag_item_id: pricetagItem?.unique_id,
//           },
//         });

//         // purchase order
//         const po = poItem
//           ? await PurchaseOrder.findFirst({
//               where: {
//                 unique_id: poItem.order_id,
//               },
//             })
//           : null;

//         // inquiry bisa include item_request dari sini
//         const inquiry = po
//           ? await InquiriesModel.findFirst({
//               where: {
//                 reference: "so",
//                 reference_id: po.unique_id,
//               },
//             })
//           : null;

//         // item request bisa include item_request_trail dari sini
//         const itemRequest = inquiry
//           ? await ItemRequestModel.findFirst({
//               where: {
//                 inquiry_id: inquiry.unique_id,
//               },
//             })
//           : null;

//         // item request trail
//         const itemRequestTrail = itemRequest
//           ? await ItemRequestTrailModel.findFirst({
//               where: {
//                 item_request_id: itemRequest.unique_id,
//                 reference: "pr",
//               },
//             })
//           : null;

//         // purchase request
//         const pr = itemRequestTrail
//           ? await PurchaseRequestModel.findFirst({
//               where: {
//                 unique_id: itemRequestTrail.reference_id,
//               },
//             })
//           : null;

//         const vendorName = item.vendor?.name || "Unknown Vendor";

//         // buat group vendor kalau belum ada
//         if (!groupedVendor[vendorName]) {
//           groupedVendor[vendorName] = {
//             vendor: vendorName,
//             item: [],
//           };
//         }

//         // push item ke vendor yang sama
//         if (pr) {
//           groupedVendor[vendorName].item.push({
//             // catalogue_name: pricetagItem?.catalogue?.name || null,
//             po_unique_code: po?.unique_code || null,
//             quantity: item.quantity,
//             pr_id: pr?.unique_id || null,
//             unique_code: pr?.unique_code || null,
//           });
//         }
//       }
//     }

//     // ubah object jadi array + hanya yang punya item
//     const result = Object.values(groupedVendor).filter((v) => v.item.length > 0);

//     await BaseResponse(res, 200, req.result_token, result);
//   } catch (error) {
//     res.status(500).json({
//       success: false,
//       message: error.message,
//     });
//   }
// });

// item vendor versi improve
CanvassingVendorControllers.post(`/item-vendor`, VerifyToken(), async (req, res) => {
  try {
    const { keyword = "", page = 1, limit = 10 } = req.body;
    const skip = (Number(page) - 1) * Number(limit);
    const take = Number(limit);
    const keywordLower = keyword.toLowerCase().trim();

    // ─── 1a. Fetch by vendor name ─────────────────────────────────────────────
    const byVendor = await CanvassingVendorModel.findMany({
      include: { vendor: true, canvassing_item: true },
      ...(keywordLower && {
        where: {
          vendor: { name: { contains: keywordLower } },
        },
      }),
    });

    // ─── 1b. Fetch by catalogue name ─────────────────────────────────────────
    // cari canvassing_item_id yang pricetag-nya cocok dengan keyword
    let canvassingIdsByCatalogue = [];
    if (keywordLower) {
      const matchedPriceTags = await PriceTagItemModel.findMany({
        where: {
          reference: "canvassing_item",
          catalogue: { name: { contains: keywordLower } },
        },
        select: { reference_id: true },
      });
      canvassingIdsByCatalogue = matchedPriceTags.map((p) => p.reference_id);
    }

    const byVendorIds = new Set(byVendor.map((i) => i.unique_id));

    // ─── 1c. Fetch canvassing vendor by catalogue match ───────────────────────
    const byCatalogue =
      canvassingIdsByCatalogue.length > 0
        ? await CanvassingVendorModel.findMany({
            include: { vendor: true, canvassing_item: true },
            where: {
              canvassing_item_id: { in: canvassingIdsByCatalogue },
              // hindari duplikat dengan byVendor
              unique_id: { notIn: [...byVendorIds] },
            },
          })
        : [];

    // ─── 1d. Gabungkan hasil vendor + catalogue match ─────────────────────────
    const canvassingVendor = [...byVendor, ...byCatalogue];
    const validItems = canvassingVendor.filter((i) => i.canvassing_item);
    const canvassingItemIds = validItems.map((i) => i.canvassing_item.unique_id);

    if (canvassingItemIds.length === 0) {
      return await BaseResponse(res, 200, req.result_token, {
        data: [],
        meta: { total: 0, page: Number(page), limit: take, total_page: 0 },
      });
    }

    // ─── 2. Batch PriceTagItem (tanpa filter keyword lagi) ────────────────────
    const priceTagItems = await PriceTagItemModel.findMany({
      where: {
        reference: "canvassing_item",
        reference_id: { in: canvassingItemIds },
      },
      include: {
        catalogue: {
          include: {
            brand: {
              select: {
                name: true,
              },
            },
          },
        },
      },
    });

    // kalau hasil priceTagItems kosong setelah filter catalogue, return empty
    if (keywordLower && priceTagItems.length === 0) {
      return await BaseResponse(res, 200, req.result_token, {
        data: [],
        meta: { total: 0, page: Number(page), limit: take, total_page: 0 },
      });
    }

    const priceTagByCanvassingId = new Map(priceTagItems.map((p) => [p.reference_id, p]));
    const priceTagIds = priceTagItems.map((p) => p.unique_id).filter(Boolean);

    // ─── 3. Batch PurchaseOrderItem ───────────────────────────────────────────
    const poItems = await PurchaseOrderItemModel.findMany({
      where: { pricetag_item_id: { in: priceTagIds } },
    });

    const poItemByPriceTagId = new Map(poItems.map((p) => [p.pricetag_item_id, p]));
    const orderIds = [...new Set(poItems.map((p) => p.order_id).filter(Boolean))];

    // ─── 4. Batch PurchaseOrder ───────────────────────────────────────────────
    const purchaseOrders = await PurchaseOrder.findMany({
      where: { unique_id: { in: orderIds } },
    });

    const poByOrderId = new Map(purchaseOrders.map((p) => [p.unique_id, p]));
    const poUniqueIds = purchaseOrders.map((p) => p.unique_id);

    // ─── 5. Batch Inquiry ─────────────────────────────────────────────────────
    const inquiries = await InquiriesModel.findMany({
      where: { reference: "so", reference_id: { in: poUniqueIds } },
    });

    const inquiryByPoId = new Map(inquiries.map((i) => [i.reference_id, i]));
    const inquiryIds = inquiries.map((i) => i.unique_id);

    // ─── 6. Batch ItemRequest ─────────────────────────────────────────────────
    const itemRequests = await ItemRequestModel.findMany({
      where: { inquiry_id: { in: inquiryIds } },
    });

    const itemRequestByInquiryId = new Map(itemRequests.map((r) => [r.inquiry_id, r]));
    const itemRequestIds = itemRequests.map((r) => r.unique_id);

    // ─── 7. Batch ItemRequestTrail ────────────────────────────────────────────
    const itemRequestTrails = await ItemRequestTrailModel.findMany({
      where: { item_request_id: { in: itemRequestIds }, reference: "pr" },
    });

    const trailByItemRequestId = new Map(itemRequestTrails.map((t) => [t.item_request_id, t]));
    const prIds = [...new Set(itemRequestTrails.map((t) => t.reference_id).filter(Boolean))];

    // ─── 8. Batch PurchaseRequest ─────────────────────────────────────────────
    const purchaseRequests = await PurchaseRequestModel.findMany({
      where: { unique_id: { in: prIds } },
    });

    const prById = new Map(purchaseRequests.map((p) => [p.unique_id, p]));

    // ─── 9. Assemble + group ──────────────────────────────────────────────────
    const groupedVendor = {};

    for (const item of validItems) {
      const canvassingItemId = item.canvassing_item.unique_id;

      const priceTagItem = priceTagByCanvassingId.get(canvassingItemId);
      const poItem = priceTagItem ? poItemByPriceTagId.get(priceTagItem.unique_id) : null;
      const po = poItem ? poByOrderId.get(poItem.order_id) : null;
      const inquiry = po ? inquiryByPoId.get(po.unique_id) : null;
      const itemRequest = inquiry ? itemRequestByInquiryId.get(inquiry.unique_id) : null;
      const trail = itemRequest ? trailByItemRequestId.get(itemRequest.unique_id) : null;
      const pr = trail ? prById.get(trail.reference_id) : null;

      if (!pr) continue;

      const vendorName = item.vendor?.name || "Unknown Vendor";

      if (!groupedVendor[vendorName]) {
        groupedVendor[vendorName] = { vendor: vendorName, item: [] };
      }

      groupedVendor[vendorName].item.push({
        catalogue_name: priceTagItem?.catalogue?.name || null,
        po_unique_code: po?.unique_code || null,
        quantity: item.quantity,
        pr_id: pr.unique_id,
        unique_code: pr.unique_code,
      });
    }

    // ─── 10. Pagination di hasil akhir ────────────────────────────────────────
    const allResult = Object.values(groupedVendor).filter((v) => v.item.length > 0);
    const total = allResult.length;
    const total_page = Math.ceil(total / take);
    const paginatedResult = allResult.slice(skip, skip + take);

    const extra = {
      current_page: Number(page),
      total_page: total_page,
      total_data: total,
      data: paginatedResult,
    };

    await BaseResponse(res, 200, req.result_token, paginatedResult, "berhasil", true, extra);
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// delete
CanvassingVendorControllers.post(`/canvassing-vendor-delete`, VerifyToken(), async (req, res) => {
  try {
    var data = await req.body;
    const { result_token } = await req;

    const itemIds = new Set();

    const upsert = await ps.$transaction(async (tx) => {
      for (const e of data) {
        const hapusData = { unique_id: e, created_by: result_token?.unique_id };
        const hapus = await HelperDelete(tx, "canvassing_vendor", hapusData, []);
        if (hapus?.message?.canvassing_item_id) {
          itemIds.add(hapus.message.canvassing_item_id);
        }
      }
    });

    await BaseResponse(res, 201, req.result_token, false, "berhasil delete");

    (async () => {
      try {
        for (const itemId of itemIds) {
          await syncCanvassingItemByUniqueId(itemId);
        }
      } catch (err) {
        console.error("[ES Sync] canvassing-vendor-delete error:", err.message);
      }
    })();
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
});

export default CanvassingVendorControllers;
