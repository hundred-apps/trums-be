import express from "express";
import { GenerateMd5, GenerateString } from "../../libs/HandleGenerate";
import { ServicePurchaseRequest } from "../../services/scm/PurchaseRequest";

const PurchaseRequestControllers = express.Router();

// create
PurchaseRequestControllers.post(`/purchase-request-create`, async (req, res) => {
  try {
    var data = await req.body;
    const { result_token } = await req;

    data = { ...data, created_by: result_token?.unique_id || "6e4de569e4c7e869ea3a9c9de128148a" };

    if (!data.unique_id) {
      const generateId = await GenerateString();
      data = { ...data, unique_id: generateId };
    }

    const pr = new ServicePurchaseRequest(data);

    const upsert = await pr.upsert();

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
PurchaseRequestControllers.get(`/purchase-request-read/:uid?`, async (req, res) => {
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

    const find = new ServicePurchaseRequest(data);

    var result;

    if (uid) {
      result = await find.get();

      if (!result) {
        return res.status(404).json({
          success: false,
          message: "data tidak ditemukan",
        });
      }

      result = result;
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

// update
PurchaseRequestControllers.put(`/purchase-request-update/:uid`, async (req, res) => {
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
PurchaseRequestControllers.delete(`/purchase-request-delete/:uid`, async (req, res) => {
  try {
    const { uid } = await req.params;

    const pr = await new ServicePurchaseRequest({ unique_id: uid });

    const hapus = await pr.delete();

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

export default PurchaseRequestControllers;
