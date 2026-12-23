import express from "express";
import { ServiceAddress } from "../services/Address";
import { VerifyToken } from "../libs/jwt";
import UploadFile from "../libs/HandleUpload";
import { uploadFiles } from "../libs/UploadFiles";
import ps from "../models/PrismaModel";
import { BaseResponse } from "../libs/BaseRespon";
import { HelperDelete } from "../helper/HelperDelete";
import { syncAllCanvassingToElastic, syncToElastic } from "../helper/SycnElasticSearch";

const ElasticSearchControllers = express.Router();

// create
ElasticSearchControllers.post(`/sync-elastic-catalogues`, VerifyToken(), async (req, res) => {
  try {
    var data = await req.body;
    const { result_token } = await req;

    const sync = await syncToElastic({
      index: "catalogues",
      action: "upsert",
      id: data.unique_id,
      data: {
        id: data.id,
        unique_id: data.unique_id,
        unique_code: data.unique_code ?? null,
        name: data.name ?? null,
        brand_name: data.brand_id ? data.brand.name : null,
        year: data.year ?? null,
        sn: data.sn ?? null,
        description: data.description ?? null,
        berat: data.berat ?? null,
        length: data.length ?? null,
        width: data.width ?? null,
        height: data.height ?? null,
        volume: data.volume ?? null,
        is_asset: data.is_asset ?? null,
        type: data.type ?? null,
        created_by: data.people.name ?? null,
        created_at: data.created_at ?? null,
        updated_at: data.updated_at ?? null,
        files: data.files.map((file) => ({
          filename: file.filename,
          filename_original: file.filename_original,
          mime_type: file.mime_type,
          image_path: file.image_path,
        })),
      },
    });

    if (!sync.success) {
      throw new Error("sync error ", sync.data);
    }

    await BaseResponse(res, 201, req.result_token, data);
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message,
    });
  }
});

ElasticSearchControllers.post(`/sync-elastic-pricetag-item`, VerifyToken(), async (req, res) => {
  try {
    var data = await req.body;
    const { result_token } = await req;

    const sync = await syncToElastic({
      index: "pricetag_item",
      action: "upsert",
      id: data.unique_id,
      data: data,
    });

    if (!sync.success) {
      throw new Error("sync error ", sync.data);
    }
    await BaseResponse(res, 201, req.result_token, data);
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message,
    });
  }
});

ElasticSearchControllers.post(`/sync-elastic-canvassing`, VerifyToken(), async (req, res) => {
  try {
    const batchSize = Number(req.body?.batchSize) || 100;
    const result = await syncAllCanvassingToElastic({ batchSize });

    await BaseResponse(res, 200, req.result_token, result);
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message,
    });
  }
});

export default ElasticSearchControllers;
