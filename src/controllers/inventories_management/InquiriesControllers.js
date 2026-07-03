import express from "express";
import { ServicesInquiries } from "../../services/inventory_management/Inquiries";
import { VerifyToken } from "../../libs/jwt";
import ps from "../../models/PrismaModel";
import UploadFile from "../../libs/HandleUpload";
import { BaseResponse } from "../../libs/BaseRespon";
import { HelperDelete } from "../../helper/HelperDelete";
import { SendNotif } from "../../libs/handleNotification";
import { HelperSetupFiles } from "../../helper/HelperFiles";
import { sendWhatsappNotification } from "../../libs/SendNotificationWhatsapp";
import { syncToElastic } from "../../helper/SycnElasticSearch";
import InquiriesModel from "../../models/inventory_management/InquiriesModel";
import CanvassingModel from "../../models/scm/CanvassingModel";

const InquiriesControllers = express.Router();

// create
InquiriesControllers.post(`/inquiries-create`, UploadFile.any("files"), VerifyToken(), async (req, res) => {
  try {
    let data = req.body;
    const files = req.files || [];
    const { result_token } = req;

    // created_by
    data.created_by = result_token?.unique_id || "52c4608c2f126708211b9e0a60eaf050";

    const { rootFiles, itemFilesMap } = await HelperSetupFiles(files, req.body, ["item_request"]);
    data.files = rootFiles;

    data.item_request = (data.item_request || []).map((item, i) => ({
      ...item,
      files: itemFilesMap["item_request"]?.[i] || [],
    }));

    const inquiries = new ServicesInquiries(data);

    const upsert = await ps.$transaction(
      async (tx) => {
        return await inquiries.upsert(tx, req.relation);
      },
      { timeout: 20000, maxWait: 30000 },
    );

    if (upsert.success) {
      upsert.message.requester = data.created_by;

      if (upsert.action === "add") {
        void sendWhatsappNotification("create_inquiry", upsert.message);
      } else if (upsert.action === "update") {
        void sendWhatsappNotification("edit_inquiry", upsert.message);
      }

      void syncToElastic("inquiries", upsert.action, upsert.message, {
        relatedItems: "item_request",
      });
    }

    await BaseResponse(res, 201, req.result_token, upsert.message);
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
});

// read
InquiriesControllers.get(`/inquiries-read/:uid?`, VerifyToken(), async (req, res) => {
  try {
    const { uid } = await req.params;
    const { page = 1, limit = 10 } = req.query;
    // const filter = req.body;

    const data = {
      unique_id: uid,
      page,
      limit,
      // filter,
    };

    const inquiries = new ServicesInquiries(data);
    var result;

    if (uid) {
      const find = await inquiries.get(req.relation);

      if (!find) {
        await BaseResponse(res, 404, req.result_token, null, false);
        return;
      }

      // if (find.item_request) {
      //   for (const e of find.item_request) {
      //     await ProcessSync("catalogue", e.catalogue_id, e.catalogue_version, e);
      //   }
      // }

      result = find;
    } else {
      const find = await inquiries.getAll(req.relation);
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

InquiriesControllers.get("/inquiries-progress", VerifyToken(), async (req, res) => {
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
InquiriesControllers.post(`/inquiries-delete`, VerifyToken(), async (req, res) => {
  try {
    var data = await req.body;
    const { result_token } = await req;

    const upsert = await ps.$transaction(async (tx) => {
      for (const e of data) {
        const hapusData = { unique_id: e, created_by: result_token?.unique_id };
        const hapus = await HelperDelete(tx, "inquiries", hapusData, true);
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

export default InquiriesControllers;
