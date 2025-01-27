import express from "express";
import { GenerateString } from "../../libs/HandleGenerate";
import PaymentModel from "../../models/finance_management/PaymentModel";
import { ServicePayment } from "../../services/finance_management/Payment";

const PaymentControllers = express.Router();

const model = PaymentModel;

// create
PaymentControllers.post(`/payment-create`, async (req, res) => {
  try {
    var data = await req.body;
    const { result_token } = await req;

    data = { ...data, created_by: result_token?.unique_id || "6e4de569e4c7e869ea3a9c9de128148a" };

    if (!data.unique_id) {
      const generateId = await GenerateString();
      data = { ...data, unique_id: generateId };
    }

    const payment = await new ServicePayment(data);
    const upsert = await payment.upsert();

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
PaymentControllers.get(`/payment-read/:uid?`, async (req, res) => {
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
    const payment = await new ServicePayment(data);

    if (uid) {
      const find = await payment.get();

      if (!find) {
        res.status(200).json({
          success: false,
          message: "data tidak ditemukan",
        });
        return;
      }

      result = find;
    } else {
      const find = await payment.getAll();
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
PaymentControllers.put(`/payment-update/:uid`, async (req, res) => {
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
PaymentControllers.delete(`/payment-delete/:uid`, async (req, res) => {
  try {
    const { uid } = await req.params;
    const payment = await new ServicePayment({ unique_id: uid });

    const hapus = await payment.delete();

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

export default PaymentControllers;
