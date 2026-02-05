import express from "express";
import BillItemModel from "../../models/finance_management/BillItemModel";
import { ServiceBillItem } from "../../services/finance_management/BillItem";
import ProcessSync from "../../libs/ReadSync";
import ps from "../../models/PrismaModel";
import { VerifyToken } from "../../libs/jwt";
import { BaseResponse } from "../../libs/BaseRespon";
import { HelperDelete } from "../../helper/HelperDelete";

const BillItemControllers = express.Router();

const model = BillItemModel;

// create
BillItemControllers.post(`/bill-item-create`, VerifyToken(), async (req, res) => {
  try {
    var data = await req.body;
    const { result_token } = await req;

    data = { ...data, created_by: result_token?.unique_id || "52c4608c2f126708211b9e0a60eaf050" };

    const bill_item = await new ServiceBillItem(data);
    const upsert = await ps.$transaction(async (tx) => {
      return await bill_item.upsert(tx);
    });

    await BaseResponse(res, 201, req.result_token, upsert.message);
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message,
    });
  }
});

// read
BillItemControllers.get(`/bill-item-read/:uid?`, VerifyToken(), async (req, res) => {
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
    const bill_item = await new ServiceBillItem(data);

    if (uid) {
      const find = await bill_item.get();

      if (!find) {
        return await BaseResponse(res, 404, req.result_token, result, "data tidak ditemukan", false);

        return;
      }

      // const sync = await ProcessSync("catalogue", find.catalogue_id, find.catalogue_version, find);

      result = find;
    } else {
      const find = await bill_item.getAll();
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
BillItemControllers.post(`/bill-item-delete/:uid`, VerifyToken(), async (req, res) => {
  try {
    var data = await req.body;
    const { result_token } = await req;

    const upsert = await ps.$transaction(async (tx) => {
      for (const e of data) {
        const hapusData = { unique_id: e, created_by: result_token?.unique_id };
        const hapus = await HelperDelete(tx, "bill_item", hapusData);
      }
    });

    await BaseResponse(res, 201, req.result_token, false, "berhasil delete");
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message,
    });
  }
});

export default BillItemControllers;
