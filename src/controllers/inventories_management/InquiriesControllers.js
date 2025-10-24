import express from "express";
import CekUserAgent from "../../libs/CekUserAgent";
import { ServicesInquiries } from "../../services/inventory_management/Inquiries";
import { VerifyToken } from "../../libs/jwt";
import ps from "../../models/PrismaModel";
import ProcessSync from "../../libs/ReadSync";
import UploadFile from "../../libs/HandleUpload";

const InquiriesControllers = express.Router();

// create
InquiriesControllers.post(`/inquiries-create`, VerifyToken(), UploadFile.any("files"), async (req, res) => {
  try {
    var data = await req.body;
    const files = await req.files;
    const { result_token } = await req;

    data = { ...data, created_by: result_token?.unique_id || "52c4608c2f126708211b9e0a60eaf050" };

    if (files && files.length > 0) data = { ...data, files: files };

    const inquiries = new ServicesInquiries(data);

    const upsert = await ps.$transaction(
      async (tx) => {
        return await inquiries.upsert(tx);
      },
      { timeout: 20000, maxWait: 30000 }
    );

    res.status(201).json({
      success: true,
      message: "berhasil",
      data: upsert.message,
    });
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
    const filter = req.body;

    const data = {
      unique_id: uid,
      page,
      limit,
      filter,
    };

    const inquiries = new ServicesInquiries(data);
    var result;

    if (uid) {
      const find = await inquiries.get();

      if (!find) {
        res.status(404).json({
          success: false,
          message: "data tidak ditemukan",
        });
        return;
      }

      for (const e of find.item_request) {
        const sync = await ProcessSync("catalogue", e.catalogue_id, e.catalogue_version, e);
      }

      result = find;
    } else {
      const find = await inquiries.getAll();
      result = find;
    }

    res.status(200).json({
      success: true,
      message: "berhasil",
      data: result,
    });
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
    const data = await req.body;

    for (const e of data) {
      const inquiries = new ServicesInquiries({ unique_id: e });

      const hapus = await inquiries.delete();
    }

    res.status(200).json({
      success: true,
      message: "berhasil delete",
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
});

export default InquiriesControllers;
