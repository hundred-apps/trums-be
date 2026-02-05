import express from "express";
import MenuModel from "../models/MenuModel";
import { ServicesMenu } from "../services/Menu";
import { VerifyToken } from "../libs/jwt";
import ps from "../models/PrismaModel";
import { BaseResponse } from "../libs/BaseRespon";
import { HelperDelete } from "../helper/HelperDelete";

const MenuControllers = express.Router();

const model = MenuModel;

// create
MenuControllers.post(`/menu-create`, VerifyToken(), async (req, res) => {
  try {
    var data = await req.body;
    const { result_token } = await req;

    data = { ...data, created_by: result_token?.unique_id || "52c4608c2f126708211b9e0a60eaf050" };

    const upsert = await ps.$transaction(async (tx) => {
      if (data.parent_name) {
        const findParent = await tx.menus.findFirst({
          where: {
            name: data.parent_name,
          },
        });

        if (!findParent) {
          return false;
        }

        data = { ...data, parent_id: findParent.unique_id };

        delete data.parent_name;
      }

      const menu = new ServicesMenu(data);

      return await menu.upsert(tx);
    });

    if (!upsert) return await BaseResponse(res, 404, req.result_token, false, "parent tidak ditemukan", false);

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
    var data = await req.body;
    const { result_token } = await req;

    const upsert = await ps.$transaction(async (tx) => {
      for (const e of data) {
        const hapusData = { unique_id: e, created_by: result_token?.unique_id };
        const hapus = await HelperDelete(tx, "menus", hapusData);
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

export default MenuControllers;
