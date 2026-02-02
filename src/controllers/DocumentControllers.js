import express from "express";
import ContactModel from "../models/ContactModel";
import { ServiceContact } from "../services/Contact";
import { VerifyToken } from "../libs/jwt";
import ps from "../models/PrismaModel";
import { BaseResponse } from "../libs/BaseRespon";
import { ServicesDocument } from "../services/Document";

const DocumentControllers = express.Router();

// create
DocumentControllers.post(`/documents-create`, VerifyToken(), async (req, res) => {
  try {
    var data = await req.body;
    const { result_token } = await req;

    data = { ...data, created_by: result_token?.unique_id || "52c4608c2f126708211b9e0a60eaf050" };

    const document = await new ServicesDocument(data);

    const upsert = await ps.$transaction(async (tx) => {
      return await document.upsert(tx);
    });

    await BaseResponse(res, 201, req.result_token, upsert.message);
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message,
    });
  }
});

// read
DocumentControllers.get(`/documents-read/:uid?`, VerifyToken(), async (req, res) => {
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

    var result;
    const document = await new ServicesDocument(data);

    if (uid) {
      const find = await document.get();

      if (!find) {
        return await BaseResponse(res, 404, req.result_token, result, "data tidak ditemukan", false);

        return;
      }

      result = find;
    } else {
      const find = await document.getAll();
      result = find;
    }

    await BaseResponse(res, 200, req.result_token, result);
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message,
    });
  }
});

// delete
DocumentControllers.post(`/documents-delete`, VerifyToken(), async (req, res) => {
  try {
    const data = await req.body;

    for (const e of data) {
      const document = await new ServicesDocument({ unique_id: e });
      const hapus = await document.delete();
    }

    await BaseResponse(res, 201, req.result_token, false, "berhasil delete");
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message,
    });
  }
});

export default DocumentControllers;
