import express from "express";
import { ServicesCanvassing } from "../../services/scm/Canvassing";
import { VerifyToken } from "../../libs/jwt";
import UploadFile from "../../libs/HandleUpload";
import { BaseResponse } from "../../libs/BaseRespon";
import CanvassingModel from "../../models/scm/CanvassingModel";
import { CekPermissions } from "../../libs/CekPermission";
import ApprovalPermissionPic from "../../models/ApprovalPermissionPicModel";
import { HelperDelete } from "../../helper/HelperDelete";
import ps from "../../models/PrismaModel";
import { SendNotif } from "../../libs/handleNotification";
import { DeleteFiles } from "../../libs/DeleteFiles";
import { sendWhatsappNotification } from "../../libs/SendNotificationWhatsapp";
import { GetInquirySource } from "../../helper/HelperCanvassing";
import ContactModel from "../../models/ContactModel";
import { syncToElastic } from "../../helper/SycnElasticSearch";
import InquiriesModel from "../../models/inventory_management/InquiriesModel";

const CanvassingControllers = express.Router();

// create
CanvassingControllers.post(`/canvassing-create`, UploadFile.any("files"), VerifyToken(), async (req, res) => {
  const files = req.files || [];

  let savedFiles = files;
  try {
    let data = req.body;
    const { result_token } = req;

    // created_by
    data.created_by = result_token?.unique_id || "52c4608c2f126708211b9e0a60eaf050";

    // Map penampung
    const rootFiles = []; // files[i]
    const itemFiles = {}; // { itemIdx: [files] }
    const vendorFiles = {}; // { itemIdx: { vendorIdx: [files] } }

    // Grouping
    for (const f of files) {
      let m;

      if (f.fieldname === "files") {
        rootFiles.push(f);
        continue;
      }

      // ✅ ROOT files[i]
      m = f.fieldname.match(/^files\[(\d+)\]$/);
      if (m) {
        rootFiles.push(f);
        continue;
      }

      // ✅ canvassing_items[i][files]
      m = f.fieldname.match(/^canvassing_items\[(\d+)\]\[files\]$/);
      if (m) {
        (itemFiles[m[1]] ??= []).push(f);
        continue;
      }

      // ✅ canvassing_items[i][canvassing_vendor][j][files]
      m = f.fieldname.match(/^canvassing_items\[(\d+)\]\[canvassing_vendor\]\[(\d+)\]\[files\]$/);
      if (m) {
        const [, i, j] = m;
        vendorFiles[i] ??= {};
        (vendorFiles[i][j] ??= []).push(f);
        continue;
      }
    }

    // Assign root files
    data.files = rootFiles;

    // Assign ke body canvassing
    data.canvassing_items = (data.canvassing_items || []).map((item, i) => ({
      ...item,
      files: itemFiles[i] || [],
      canvassing_vendor: (item.canvassing_vendor || []).map((v, j) => ({
        ...v,
        files: vendorFiles[i]?.[j] || [],
      })),
    }));

    const canvassing = new ServicesCanvassing(data);
    // const upsert = await canvassing.upsert();

    const upsert = await ps.$transaction(
      async (tx) => {
        return await canvassing.upsert(tx);
      },
      { timeout: 20000, maxWait: 30000 },
    );

    // const Notif = await SendNotif({
    //   title: { id: "Canvassing", en: "Canvassing" },
    //   body: {
    //     id: upsert.action === "update" ? "Canvassing diubah" : "Canvassing dibuat",
    //     en: upsert.action === "update" ? "Canvassing edited" : "Canvassing created",
    //   },
    //   payload: upsert,
    //   sending: result_token,
    // });

    // if (!Notif.success) {
    //   throw new Error(`error notification  ${Notif.message}`);
    // }

    await BaseResponse(res, 201, req.result_token, upsert.message);

    (async () => {
      try {
        if (upsert.success) {
          upsert.message.requester = data.created_by;

          await GetInquirySource(upsert.message);

          if (data.status === "canvassing") {
            if (data.canvassing_items && data.canvassing_items.length > 0) {
              const result = [];

              for (const item of data.canvassing_items) {
                for (const vendor of item.canvassing_vendor) {
                  // hanya data baru yang ditambahkan user

                  if (vendor.unique_id === "null") {
                    const findVendor = await ContactModel.findUnique({
                      where: {
                        unique_id: vendor?.vendor_id,
                      },
                    });

                    result.push({
                      item_id: vendor.catalogue_id,
                      item_name: vendor.catalogue_name,
                      vendor_name: findVendor?.name || "",
                    });
                  }
                }
              }

              if (result.length > 0) {
                upsert.message.items = await result;

                await sendWhatsappNotification("create_canvassing", upsert.message);
              } else {
                if (upsert.action === "update") {
                  await sendWhatsappNotification("edit_canvassing", upsert.message);
                }
              }
            }
          } else if (data.status === "pending_approval_rab") {
            await sendWhatsappNotification("pending_approval_rab", upsert.message);
          } else if (data.status === "pending_approval") {
            await sendWhatsappNotification("pending_approval", upsert.message);
          } else if (data.status === "done") {
            await sendWhatsappNotification("rab_done", upsert.message);
          } else if (data.status === "cancel") {
            await sendWhatsappNotification("rab_cancel", upsert.message);
          }

          void syncToElastic("canvassing", upsert.action, upsert.message, {
            relatedItems: "canvassing_item",
          });
        }
      } catch (err) {
        // console.error(err);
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
});

// read
CanvassingControllers.get(`/canvassing-read/:uid?`, VerifyToken(), async (req, res) => {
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

    const canvassing = new ServicesCanvassing(data);
    var result;

    if (uid) {
      const find = await canvassing.get();

      if (!find) {
        await BaseResponse(res, 404, req.result_token, null, false);
        return;
      }

      result = find;
    } else {
      const find = await canvassing.getAll();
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

// read pending approval
CanvassingControllers.get(`/canvassing-pending-approval`, VerifyToken(), async (req, res) => {
  try {
    const { page = 1, limit = 10 } = req.query;
    const skip = (page - 1) * limit;

    const findPermsiion = await ApprovalPermissionPic.findFirst({
      where: {
        pic_id: req.result_token.unique_id,
      },
    });

    if (!findPermsiion || (findPermsiion.step !== 1 && findPermsiion.step !== 2)) {
      return res.status(403).json({
        success: false,
        message: "You don't have permission",
      });
    }

    var status = {};
    if (findPermsiion.step === 1) {
      status = "pending_approval_rab";
    } else if (findPermsiion.step === 2) {
      status = "pending_approval";
    }

    const totalData = await CanvassingModel.count({
      where: {
        status: status,
      },
    });

    const find = await CanvassingModel.findMany({
      where: {
        status: status,
      },
      skip: parseInt(skip),
      take: parseInt(limit),
    });

    const result = {
      current_page: parseInt(page),
      total_page: Math.ceil(totalData / limit), // Gunakan total data
      total_data: totalData, // Total data dari query count
      query: find,
    };

    await BaseResponse(res, 200, req.result_token, result);
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
});

CanvassingControllers.get("/canvassing-progress", VerifyToken(), async (req, res) => {
  try {
    const inquiries = await InquiriesModel.findMany({
      where: {
        type: "sales_inquiry",
      },
      include: {
        item_request: true,
      },
    });

    const canvassings = await CanvassingModel.findMany({
      include: {
        canvassing_item: {
          include: {
            canvassing_vendor: true,
          },
        },
      },
    });

    const result = inquiries.map((inq) => {
      // Cari canvassing berdasarkan source_document = unique_code inquiry
      const canvassing = canvassings.find((c) => c.source_document === inq.unique_code);

      const totalItem = inq.item_request.length;
      let completedItem = 0;

      if (canvassing) {
        completedItem = inq.item_request.filter((item) => {
          const canvassingItem = canvassing.canvassing_item.find((ci) => ci.catalogue_id === item.catalogue_id);

          return canvassingItem && canvassingItem.canvassing_vendor && canvassingItem.canvassing_vendor.length > 0;
        }).length;
      }

      return {
        unique_id: inq.unique_id,
        unique_code: inq.unique_code,
        status: inq.status,

        ref_code: canvassing?.unique_code ?? null,
        ref_id: canvassing?.unique_id ?? null,

        total_item: totalItem,
        completed_item: completedItem,
        progress: totalItem > 0 ? Number(((completedItem / totalItem) * 100).toFixed(2)) : 0,
      };
    });

    await BaseResponse(res, 200, req.result_token, result, "Berhasil mengambil progress canvassing");
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message,
    });
  }
});

// delete
CanvassingControllers.post(`/canvassing-delete`, VerifyToken(), async (req, res) => {
  try {
    var data = await req.body;
    const { result_token } = await req;

    const upsert = await ps.$transaction(async (tx) => {
      for (const e of data) {
        const hapusData = { unique_id: e, created_by: result_token?.unique_id };
        const hapus = await HelperDelete(tx, "canvassing", hapusData, ["canvassing_item"]);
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

export default CanvassingControllers;
