import express from "express";
import { ServicesCanvassingVendor } from "../../services/scm/CanvassingVendor";
import { VerifyToken } from "../../libs/jwt";
import ps from "../../models/PrismaModel";
import { BaseResponse } from "../../libs/BaseRespon";
import UploadFile from "../../libs/HandleUpload";
import { HelperDelete } from "../../helper/HelperDelete";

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
