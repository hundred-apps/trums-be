import express from "express";
import CekUserAgent from "../../libs/CekUserAgent";
import { ServicesInquiries } from "../../services/inventory_management/Inquiries";
import { VerifyToken } from "../../libs/jwt";
import ps from "../../models/PrismaModel";
import ProcessSync from "../../libs/ReadSync";
import UploadFile from "../../libs/HandleUpload";
import { BaseResponse } from "../../libs/BaseRespon";
import LogModel from "../../models/LogModel";
import { HelperDelete } from "../../helper/HelperDelete";
import { SendNotif } from "../../libs/handleNotification";

const InquiriesControllers = express.Router();

// create
InquiriesControllers.post(`/inquiries-create`, UploadFile.any("files"), VerifyToken(), async (req, res) => {
  try {
    let data = req.body;
    const files = req.files || [];
    const { result_token } = req;

    // created_by
    data.created_by = result_token?.unique_id || "52c4608c2f126708211b9e0a60eaf050";

    // Penampung
    const rootFiles = [];
    const itemFiles = {};

    // Grouping
    for (const f of files) {
      if (f.fieldname === "files") {
        rootFiles.push(f);
        continue;
      }

      // files (root)
      var n = f.fieldname.match(/^files\[(\d+)\]$/);
      if (n) {
        rootFiles.push(f);
        continue;
      }
      // item_request[i][files]
      const m = f.fieldname.match(/^item_request\[(\d+)\]\[files\]$/);
      if (m) {
        (itemFiles[m[1]] ??= []).push(f);
      }
    }

    // Assign
    if (rootFiles.length) data.files = rootFiles;

    data.item_request = (data.item_request || []).map((item, i) => ({
      ...item,
      files: itemFiles[i] || [],
    }));

    const inquiries = new ServicesInquiries(data);

    const upsert = await ps.$transaction(
      async (tx) => {
        return await inquiries.upsert(tx, req.relation);
      },
      { timeout: 20000, maxWait: 30000 },
    );

    // const Notif = await SendNotif({
    //   title: { id: "Inquiries", en: "Inquiries" },
    //   body: {
    //     id: upsert.action === "update" ? "Inquiries diubah" : "Inquiries dibuat",
    //     en: upsert.action === "update" ? "Inquiries edited" : "Inquiries created",
    //   },
    //   payload: upsert,
    //   sending: result_token,
    // });

    // if (!Notif.success) {
    //   throw new Error(`error notification  ${Notif.message}`);
    // }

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
        await BaseResponse(res, 404, req.result_token, result, false);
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
