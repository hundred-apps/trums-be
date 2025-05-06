import express from "express";
import { ServicesPricelist } from "../../services/sales/Pricelist";
import { VerifyToken } from "../../libs/jwt";
import ps from "../../models/PrismaModel";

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
        res.status(404).json({
          success: false,
          message: "data tidak ditemukan",
        });
        return;
      }

      result = find;
    } else if (contact || location) {
      const find = await pricelist.TestGetWithContact(keyword);

      if (!find) {
        res.status(404).json({
          success: false,
          message: "data tidak ditemukan",
        });
        return;
      }

      result = find;
    } else {
      const find = await pricelist.getAll();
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
PricelistControllers.post(`/pricelist-delete`, VerifyToken(), async (req, res) => {
  try {
    const data = await req.body;

    for (const uid of data) {
      const pricelist = new ServicesPricelist({ unique_id: uid });

      const hapus = await pricelist.delete();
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

export default PricelistControllers;
