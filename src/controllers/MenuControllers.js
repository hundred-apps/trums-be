import express from "express";
import MenuModel from "../models/MenuModel";
import { ServicesMenu } from "../services/Menu";
import { VerifyToken } from "../libs/jwt";
import ps from "../models/PrismaModel";
import { BaseResponse } from "../libs/BaseRespon";

const MenuControllers = express.Router();

const model = MenuModel;

// create
MenuControllers.post(`/menu-create`, VerifyToken(), async (req, res) => {
  try {
    var data = await req.body;
    const { result_token } = await req;

    data = { ...data, created_by: result_token?.unique_id || "52c4608c2f126708211b9e0a60eaf050" };

    const menu = new ServicesMenu(data);

    const upsert = await ps.$transaction(async (tx) => {
      return await menu.upsert(tx);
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
MenuControllers.get(`/menu-read/:uid?`, async (req, res) => {
  try {
    const { uid } = await req.params;
    var result;
    const menu = new ServicesMenu({ unique_id: uid });

    if (uid) {
      const find = await menu.get();

      if (!find) {
        return await BaseResponse(res, 404, req.result_token, result, "data tidak ditemukan", false);

        return;
      }

      result = find;
    } else {
      const find = await menu.getAll();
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
MenuControllers.post(`/menu-delete`, async (req, res) => {
  try {
    const data = await req.body;

    for (const uid of data) {
      const menu = new ServicesMenu({ unique_id: uid });

      const hapus = await menu.delete();
    }

    await BaseResponse(res, 201, req.result_token, false, "berhasil delete");
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
});

export default MenuControllers;
