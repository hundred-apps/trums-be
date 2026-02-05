import express from "express";
import { ServicesPricelist } from "../../services/sales/Pricelist";
import { VerifyToken } from "../../libs/jwt";
import ps from "../../models/PrismaModel";
import { BaseResponse } from "../../libs/BaseRespon";
import { HelperDelete } from "../../helper/HelperDelete";

const PricelistControllers = express.Router();

// create
PricelistControllers.post(`/pricelist-create`, VerifyToken(), async (req, res) => {
  try {
    var data = await req.body;
    const { result_token } = await req;
    data = { ...data, created_by: result_token?.unique_id || "52c4608c2f126708211b9e0a60eaf050" };

    const pricelist = new ServicesPricelist(data);
    const upsert = await ps.$transaction(async (tx) => {
      return await pricelist.upsert(tx);
    });

    await BaseResponse(res, 201, req.result_token, upsert.message);
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
});

// read
PricelistControllers.post(`/pricelist-read/:uid?`, VerifyToken(), async (req, res) => {
  try {
    const { uid } = await req.params;
    const { contact, location } = await req.query;
    const { page = 1, limit = 10 } = req.query;
    const { keyword } = req.body;

    const data = {
      page,
      limit,
    };

    if (uid) data.unique_id = uid;
    if (contact) data.contact_id = contact;
    if (location) data.location_id = location;

    const pricelist = new ServicesPricelist(data);
    var result;

    if (uid) {
      const find = await pricelist.get();

      if (!find) {
        await BaseResponse(res, 404, req.result_token, result, false);

        return;
      }

      result = find;
    } else if (contact || location) {
      const find = await pricelist.TestGetWithContact(keyword);

      if (!find) {
        await BaseResponse(res, 404, req.result_token, result, false);

        return;
      }

      result = find;
    } else {
      const find = await pricelist.getAll();
      result = find;
    }

    await BaseResponse(res, 200, req.result_token, result);
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
});

// delete
PricelistControllers.post(`/pricelist-delete`, VerifyToken(), async (req, res) => {
  try {
    var data = await req.body;
    const { result_token } = await req;

    const upsert = await ps.$transaction(async (tx) => {
      for (const e of data) {
        const hapusData = { unique_id: e, created_by: result_token?.unique_id };
        const hapus = await HelperDelete(tx, "pricelist", hapusData);
      }
    });

    await BaseResponse(res, 201, req.result_token, false, "berhasil delete");
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
});

export default PricelistControllers;
