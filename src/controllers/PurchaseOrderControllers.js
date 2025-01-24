import express from "express";
import { HandlePurchaseOrder } from "../services/scm/PurchaseOrder";
import { GenerateMd5 } from "../libs/HandleGenerate";

const PurchaseOrderControllers = express.Router();

// create
PurchaseOrderControllers.post(`/purchase-order-create`, async (req, res) => {
  try {
    var data = await req.body;
    const { result_token } = await req;

    data = { ...data, created_by: result_token?.unique_id || "6e4de569e4c7e869ea3a9c9de128148a" };

    if (!data.unique_id) {
      const find = await new HandlePurchaseOrder().getAll();

      // Hitung kode baru berdasarkan jumlah yang ditemukan + 1
      const nextCodeNumber = find.length + 1;

      // Gunakan padStart untuk menambahkan angka nol di depan jika diperlukan
      const uCode = `PO ${nextCodeNumber.toString().padStart(4, "0")}`;

      data = { ...data, unique_code: uCode };

      const generateId = await GenerateMd5(`${data.unique_code}`);
      data = { ...data, unique_id: generateId };
    }

    const model = new HandlePurchaseOrder(data);

    const upsert = await model.upsert();

    if (!upsert.success) {
      return res.status(500).json({
        success: false,
        message: upsert.message,
      });
    }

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
PurchaseOrderControllers.get(`/purchase-order-read/:uid?`, async (req, res) => {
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

    const find = new HandlePurchaseOrder(data);

    var result;

    if (uid) {
      result = await find.read_by_unique_id();

      if (!result.success) {
        return res.status(404).json({
          success: false,
          message: result.message,
        });
      }

      result = result.message;
    } else {
      result = await find.getAll();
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

// read sync
PurchaseOrderControllers.get(`/purchase-order-read-sync/:uid?`, async (req, res) => {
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

    const find = new HandlePurchaseOrder(data);

    const result = await find.readSync();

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
PurchaseOrderControllers.put(`/purchase-order-update/:uid`, async (req, res) => {
  try {
    const { uid } = await req.params;
    const data = await req.body;

    const update = await model.update({
      where: {
        id: uid,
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
PurchaseOrderControllers.delete(`/purchase-order-delete/:uid`, async (req, res) => {
  try {
    const { uid } = await req.params;

    const po = await new HandlePurchaseOrder({ unique_id: uid });

    const hapus = await po.delete();

    if (!hapus.success) {
      return res.status(200).json({
        success: hapus.success,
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
      message: error.message,
    });
  }
});

export default PurchaseOrderControllers;
