import express from "express";
import { ServiceAddress } from "../services/Address";
import { VerifyToken } from "../libs/jwt";
import UploadFile from "../libs/HandleUpload";
import { uploadFiles } from "../libs/UploadFiles";
import ps from "../models/PrismaModel";

const AddressControllers = express.Router();

// create
AddressControllers.post(`/address-create`, VerifyToken(), async (req, res) => {
  try {
    var data = await req.body;
    const { result_token } = await req;

    data = { ...data, created_by: result_token?.unique_id || "52c4608c2f126708211b9e0a60eaf050" };

    const address = await new ServiceAddress(data);

    const upsert = await ps.$transaction(async (tx) => {
      return await address.upsert(tx);
    });

    res.status(201).json({
      success: true,
      message: "berhasil",
      data: upsert.message,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message,
    });
  }
});

AddressControllers.post(`/test-upload`, UploadFile.any("files"), async (req, res) => {
  try {
    var data = await req.body;
    const files = await req.files;

    if (files || files.length >= 1) {
      const result = await uploadFiles(files);
    }

    res.status(201).json({
      success: true,
      message: "berhasil",
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message,
    });
  }
});

// read
AddressControllers.get(`/address-read/:uid?`, VerifyToken(), async (req, res) => {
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
    const contact = await new ServiceAddress(data);

    if (uid) {
      const find = await contact.get();

      if (!find) {
        res.status(200).json({
          success: false,
          message: "data tidak ditemukan",
        });
        return;
      }

      result = find;
    } else {
      const find = await contact.getAll();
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
      error: error.message,
    });
  }
});

// delete
AddressControllers.post(`/address-delete`, VerifyToken(), async (req, res) => {
  try {
    const data = await req.body;

    for (const uid of data) {
      const contact = await new ServiceAddress({ unique_id: uid });

      const hapus = await contact.delete();
    }

    res.status(200).json({
      success: true,
      message: "berhasil delete",
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message,
    });
  }
});

export default AddressControllers;
