import express from "express";
import { ServicesItemRequest } from "../services/ItemRequest";
import { VerifyToken } from "../libs/jwt";
import ps from "../models/PrismaModel";
import ProcessSync from "../libs/ReadSync";
import { BaseResponse } from "../libs/BaseRespon";
import UploadFile from "../libs/HandleUpload";
import { HelperDelete } from "../helper/HelperDelete";
import { DeleteFiles } from "../libs/DeleteFiles";
import ItemRequestModel from "../models/ItemRequestModel";
import { sortDataCanvassingVendor, TotalCanvassingVendor } from "../helper/HelperItemRequest";

const ItemRequestControllers = express.Router();

// create
ItemRequestControllers.post(`/item-request-create`, UploadFile.any("files"), VerifyToken(), async (req, res) => {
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

    const item_request = new ServicesItemRequest(data);
    const upsert = await ps.$transaction(async (tx) => {
      return await item_request.upsert(tx);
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
});

// read
ItemRequestControllers.get(`/item-request-read/:uid?`, VerifyToken(), async (req, res) => {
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

    const item_request = new ServicesItemRequest(data);
    var result;

    if (uid) {
      const find = await item_request.get();

      if (!find) {
        await BaseResponse(res, 404, req.result_token, result, false);

        return;
      }

      // const sync = await ProcessSync("catalogue", find.catalogue_id, find.catalogue_version, find);

      result = find;
    } else {
      const find = await item_request.getAll();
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

// rincian canvassing vendor
ItemRequestControllers.post(`/canvassing-vendor/:uid`, VerifyToken(), async (req, res) => {
  try {
    const { uid } = req.params;
    const { sort } = req.body;

    const FindItemRequest = await ItemRequestModel.findFirst({
      where: {
        unique_id: uid,
      },
      include: {
        inquiry: {
          select: {
            unique_id: true,
            unique_code: true,
          },
        },
      },
    });

    if (!FindItemRequest) {
      await BaseResponse(res, 404, req.result_token, null, false, "item request tidak ditemukan");
      return;
    }

    await TotalCanvassingVendor(FindItemRequest, true);

    if (sort !== null) await sortDataCanvassingVendor(FindItemRequest.data_canvassing_vendor, sort);

    const result = {
      total_canvassing_vendor: FindItemRequest.total_canvassing_vendor,
      data_canvassing_vendor: FindItemRequest.data_canvassing_vendor,
    };

    await BaseResponse(res, 200, req.result_token, result);
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
});

// delete
ItemRequestControllers.post(`/item-request-delete`, VerifyToken(), async (req, res) => {
  try {
    var data = await req.body;
    const { result_token } = await req;

    const upsert = await ps.$transaction(async (tx) => {
      for (const e of data) {
        const hapusData = { unique_id: e, created_by: result_token?.unique_id };
        const hapus = await HelperDelete(tx, "item_request", hapusData, true);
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

export default ItemRequestControllers;
