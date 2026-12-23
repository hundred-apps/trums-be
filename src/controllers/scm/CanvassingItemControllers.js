import express from "express";
import { ServicesCanvassingItem } from "../../services/scm/CanvassingItem";
import ps from "../../models/PrismaModel";
import { VerifyToken } from "../../libs/jwt";
import { BaseResponse } from "../../libs/BaseRespon";
import UploadFile from "../../libs/HandleUpload";
import { HelperDelete } from "../../helper/HelperDelete";
import { DeleteFiles } from "../../libs/DeleteFiles";
import { GetInquirySource } from "../../helper/HelperCanvassing";
import { syncToElastic } from "../../helper/SycnElasticSearch";
import { HelperAttachImages } from "../../helper/HelperFiles";

const CanvassingItemControllers = express.Router();

// create
CanvassingItemControllers.post(`/canvassing-item-create`, UploadFile.any("files"), VerifyToken(), async (req, res) => {
  const files = req.files || [];

  let savedFiles = files;
  try {
    var data = await req.body;
    const files = await req.files;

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

    const canvassing_item = new ServicesCanvassingItem(data);

    const upsert = await ps.$transaction(async (tx) => {
      return await canvassing_item.upsert(tx);
    });

    await BaseResponse(res, 201, req.result_token, upsert.message);

    if (upsert.success && upsert.action !== "delete") {
      (async () => {
        try {
          if (upsert.message?.canvassing) {
            await GetInquirySource(upsert.message.canvassing);
          }

          await HelperAttachImages(upsert.message, "canvassing_item");
          if (Array.isArray(upsert.message?.canvassing_vendor) && upsert.message.canvassing_vendor.length > 0) {
            await HelperAttachImages(upsert.message.canvassing_vendor, "canvassing_vendor");
          }

          await syncToElastic("canvassing_item", upsert.action || "update", upsert.message, {
            relatedItems: ["canvassing_vendor"],
          });
        } catch (err) {
          console.error("[ES Sync] canvassing-item-create error:", err.message);
        }
      })();
    }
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
CanvassingItemControllers.get(`/canvassing-item-read/:uid?`, VerifyToken(), async (req, res) => {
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

    const canvassing_item = new ServicesCanvassingItem(data);
    var result;

    if (uid) {
      const find = await canvassing_item.get();

      if (!find) {
        await BaseResponse(res, 404, req.result_token, null, false);
        return;
      }

      result = find;
    } else {
      const find = await canvassing_item.getAll();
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
CanvassingItemControllers.post(`/canvassing-item-delete`, VerifyToken(), async (req, res) => {
  try {
    var data = await req.body;
    const { result_token } = await req;

    const upsert = await ps.$transaction(async (tx) => {
      for (const e of data) {
        const hapusData = { unique_id: e, created_by: result_token?.unique_id };
        const hapus = await HelperDelete(tx, "canvassing_item", hapusData, ["canvassing_vendor"]);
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

export default CanvassingItemControllers;
