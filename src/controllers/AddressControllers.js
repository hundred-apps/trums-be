import express from "express";
import AddressModel from "../models/AddressModel";
import { ServiceAddress } from "../services/Address";
import { VerifyToken } from "../libs/jwt";

const AddressControllers = express.Router();

const model = AddressModel;

// create
AddressControllers.post(`/address-create`, VerifyToken(), async (req, res) => {
  try {
    var data = await req.body;
    const { result_token } = await req;

    data = { ...data, created_by: result_token?.unique_id || "52c4608c2f126708211b9e0a60eaf050" };

    const address = await new ServiceAddress(data);
    const upsert = await address.upsert();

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

// read
AddressControllers.get(`/address-read/:uid?`, async (req, res) => {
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

// update
AddressControllers.put(`/address-update/:uid`, async (req, res) => {
  try {
    const { uid } = await req.params;
    const data = await req.body;

    const update = await model.update({
      where: {
        unique_id: uid,
      },
      data: data,
    });

    res.status(200).json({
      success: true,
      message: "berhasil update",
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message,
    });
  }
});

// delete
AddressControllers.delete(`/address-delete/:uid`, async (req, res) => {
  try {
    const { uid } = await req.params;
    const contact = await new ServiceAddress({ unique_id: uid });

    const hapus = await contact.delete();

    if (!hapus.success) {
      return res.status(404).json({
        success: false,
        message: hapus.message,
      });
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
