import express from "express";
import PaymentTermsModel from "../models/PaymentTerms";
import { ServicePaymentTerms } from "../services/PaymentTerms";
import { BaseResponse } from "../libs/BaseRespon";

const PaymentTermsControllers = express.Router();

const model = PaymentTermsModel;

// create
PaymentTermsControllers.post(`/payment-terms-create`, async (req, res) => {
  try {
    var data = await req.body;
    const { result_token } = await req;

    data = { ...data, created_by: result_token?.unique_id || "52c4608c2f126708211b9e0a60eaf050" };

    const paymentTerms = await new ServicePaymentTerms(data);
    const upsert = await paymentTerms.upsert();

    await BaseResponse(res, 201, req.result_token, upsert.message);
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message,
    });
  }
});

// read
PaymentTermsControllers.get(`/payment-terms-read/:uid?`, async (req, res) => {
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
    const paymentTerms = await new ServicePaymentTerms(data);

    if (uid) {
      const find = await paymentTerms.get();

      if (!find) {
        return await BaseResponse(res, 404, req.result_token, result, "data tidak ditemukan", false);

        return;
      }

      result = find;
    } else {
      const find = await paymentTerms.getAll();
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
PaymentTermsControllers.post(`/payment-terms-delete/:uid`, async (req, res) => {
  try {
    const { uid } = await req.params;
    const paymentTerms = await new ServicePaymentTerms({ unique_id: uid });

    const hapus = await paymentTerms.delete();

    if (!hapus.success) {
      return await BaseResponse(res, 404, req.result_token, false, "data tidak ditemukan", false);
    }

    await BaseResponse(res, 201, req.result_token, false, "berhasil delete");
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message,
    });
  }
});

export default PaymentTermsControllers;
