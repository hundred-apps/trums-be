import express from "express";
import { ServicesCanvassingItem } from "../../services/scm/CanvassingItem";
import ps from "../../models/PrismaModel";
import { VerifyToken } from "../../libs/jwt";

const CanvassingItemControllers = express.Router();

// create
CanvassingItemControllers.post(`/canvassing-item-create`, VerifyToken(), async (req, res) => {
  try {
    var data = await req.body;
    const { result_token } = await req;
    data = { ...data, created_by: result_token?.unique_id || "52c4608c2f126708211b9e0a60eaf050" };

    const canvassing_item = new ServicesCanvassingItem(data);

    const upsert = await ps.$transaction(async (tx) => {
      return await canvassing_item.upsert(tx);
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
CanvassingItemControllers.get(`/canvassing-item-read/:uid?`, async (req, res) => {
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

    const canvassing_item = new ServicesCanvassingItem(data);
    var result;

    if (uid) {
      const find = await canvassing_item.get();

      if (!find) {
        res.status(404).json({
          success: false,
          message: "data tidak ditemukan",
        });
        return;
      }

      result = find;
    } else {
      const find = await canvassing_item.getAll();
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
CanvassingItemControllers.put(`/canvassing-item-update/:uid`, async (req, res) => {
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
CanvassingItemControllers.delete(`/canvassing-item-delete/:uid`, async (req, res) => {
  try {
    const { uid } = await req.params;

    const canvassing_item = new ServicesCanvassingItem({ unique_id: uid });

    const hapus = await canvassing_item.delete();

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

export default CanvassingItemControllers;
