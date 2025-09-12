import express from "express";
import { VerifyToken } from "../libs/jwt";
import ps from "../models/PrismaModel";
import { ServicesItemRequestTrail } from "../services/ItemRequestTrail";

const ItemRequestTrailControllers = express.Router();

// create
ItemRequestTrailControllers.post(`/item-request-trail-create`, VerifyToken(), async (req, res) => {
  try {
    var data = await req.body;
    const { result_token } = await req;
    data = { ...data, created_by: result_token?.unique_id || "52c4608c2f126708211b9e0a60eaf050" };

    const item_request = new ServicesItemRequestTrail(data);
    const upsert = await ps.$transaction(async (tx) => {
      return await item_request.upsert(tx);
    });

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
ItemRequestTrailControllers.get(`/item-request-trail-read/:uid?`, VerifyToken(), async (req, res) => {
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

    const item_request = new ServicesItemRequestTrail(data);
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

// delete
ItemRequestTrailControllers.post(`/item-request-trail-delete`, VerifyToken(), async (req, res) => {
  try {
    const data = await req.body;

    for (const uid of data) {
      const item_request = new ServicesItemRequestTrail({ unique_id: uid });

      const hapus = await item_request.delete();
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

export default ItemRequestTrailControllers;
