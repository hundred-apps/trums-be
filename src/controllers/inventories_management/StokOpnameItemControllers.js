import express from "express";
import ps from "../../models/PrismaModel";
import { VerifyToken } from "../../libs/jwt";
import { ServiceStokOpnameItem } from "../../services/inventory_management/StokOpanameItem";

const StokOpnameItemControllers = express.Router();

// create
StokOpnameItemControllers.post(`/stok-opname-item-create`, VerifyToken(), async (req, res) => {
  try {
    var data = await req.body;
    // const { result_token } = await req;

    // data = { ...data, created_by: result_token?.unique_id || "52c4608c2f126708211b9e0a60eaf050" };

    const StokOpnameItem = await new ServiceStokOpnameItem(data);

    const upsert = await ps.$transaction(async (tx) => {
      return await StokOpnameItem.upsert(tx);
    });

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
StokOpnameItemControllers.get(`/stok-opname-item-read/:uid?`, VerifyToken(), async (req, res) => {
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
    const StokOpnameItem = await new ServiceStokOpnameItem(data);

    if (uid) {
      const find = await StokOpnameItem.get();

      if (!find) {
        res.status(200).json({
          success: false,
          message: "data tidak ditemukan",
        });
        return;
      }

      result = find;
    } else {
      const find = await StokOpnameItem.getAll();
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

// delete
StokOpnameItemControllers.post(`/stok-opname-item-delete`, VerifyToken(), async (req, res) => {
  try {
    const data = await req.body;

    for (const e of data) {
      const StokOpnameItem = await new ServiceStokOpnameItem({ unique_id: e });
      const hapus = await StokOpnameItem.delete();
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

export default StokOpnameItemControllers;
