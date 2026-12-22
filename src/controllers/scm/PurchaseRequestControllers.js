import express from "express";
import { writeFile } from "node:fs/promises";
import path from "node:path";
import { ServicePurchaseRequest } from "../../services/scm/PurchaseRequest";
import { getPurchaseRequestExport } from "../../services/scm/PurchaseRequestExport";
import { VerifyToken } from "../../libs/jwt";
import ps from "../../models/PrismaModel";
import UploadFile, { uploadDir } from "../../libs/HandleUpload";
import { BaseResponse } from "../../libs/BaseRespon";
import { HelperDelete } from "../../helper/HelperDelete";
import { DeleteFiles } from "../../libs/DeleteFiles";
import { GenerateString } from "../../libs/HandleGenerate";

const PurchaseRequestControllers = express.Router();

PurchaseRequestControllers.get(`/purchase-request-export/:uid?`, async (req, res) => {
  try {
    const forwardedProtocol = req.get("x-forwarded-proto")?.split(",")[0].trim();
    const protocol = forwardedProtocol === "https" ? "https" : req.protocol;
    const fileOrigin = `${protocol}://${req.get("host")}`;
    const file = await getPurchaseRequestExport(req.params.uid, fileOrigin);
    if (!file) {
      return await BaseResponse(res, 404, req.result_token, null, "Data tidak ditemukan", false);
    }

    const filename = `purchase-request-${await GenerateString()}.xlsx`;
    await writeFile(path.join(uploadDir, filename), file);

    res.set("Cache-Control", "no-store");
    return res.json({ success: true, filename, download_url: `/files/${filename}` });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
});

// create
PurchaseRequestControllers.post(
  `/purchase-request-create`,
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

      const pr = new ServicePurchaseRequest(data);
      const upsert = await ps.$transaction(async (tx) => {
        return await pr.upsert(tx);
      });

      if (!upsert.success) {
        return res.status(500).json({
          success: false,
          message: upsert.message,
        });
      }

      await BaseResponse(res, 201, req.result_token, upsert.message, "berhasil");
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
PurchaseRequestControllers.get(`/purchase-request-read/:uid?`, VerifyToken(), async (req, res) => {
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

    const find = new ServicePurchaseRequest(data);

    var result;

    if (uid) {
      result = await find.get();

      if (!result) {
        return await BaseResponse(res, 404, req.result_token, false, "Data tidak ditemukan", false);
      }

      result = result;
    } else {
      result = await find.getAll();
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
PurchaseRequestControllers.post(`/purchase-request-delete`, VerifyToken(), async (req, res) => {
  try {
    var data = await req.body;
    const { result_token } = await req;

    const upsert = await ps.$transaction(async (tx) => {
      for (const e of data) {
        const hapusData = { unique_id: e, created_by: result_token?.unique_id };
        const hapus = await HelperDelete(tx, "purchase_request", hapusData, true);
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

export default PurchaseRequestControllers;
