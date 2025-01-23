import express from "express";
import { GenerateMd5, GenerateString } from "../libs/HandleGenerate";
import { ServicesItemRequest } from "../services/ItemRequest";
import ItemRequestModel from "../models/ItemRequestModel";

const ItemRequestControllers = express.Router();

// create
ItemRequestControllers.post(`/item-request-create`, async (req, res) => {
  try {
    var data = await req.body;
    const { result_token } = await req;
    data = { ...data, created_by: result_token?.unique_id || "6e4de569e4c7e869ea3a9c9de128148a" };

    // Jika request datang dari browser, generate unique_id
    if (!data.unique_id) {
      const generateId = await GenerateString();
      data = { ...data, unique_id: generateId };
    }

    const item_request = new ServicesItemRequest(data);

    const upsert = await item_request.upsert();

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
ItemRequestControllers.get(`/item-request-read/:uid?`, async (req, res) => {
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
        res.status(404).json({
          success: false,
          message: "data tidak ditemukan",
        });
        return;
      }

      result = find;
    } else {
      const find = await item_request.getAll();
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

// update
ItemRequestControllers.put(`/item-request-update/:uid`, async (req, res) => {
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
      message: error.message,
    });
  }
});

// delete
ItemRequestControllers.delete(`/item-request-delete/:uid`, async (req, res) => {
  try {
    const { uid } = await req.params;
    const item_request = new ServicesItemRequest({ unique_id: uid });

    const hapus = await item_request.delete();

    if (!hapus.success) {
      res.status(404).json({
        success: false,
        message: "data tidak ditemukan",
      });
      return;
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

export default ItemRequestControllers;
