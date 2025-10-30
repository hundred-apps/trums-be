import express from "express";
import MenuModel from "../models/MenuModel";
import { ServicesMenu } from "../services/Menu";
import { VerifyToken } from "../libs/jwt";
import ps from "../models/PrismaModel";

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
MenuControllers.get(`/menu-read/:uid?`, async (req, res) => {
  try {
    const { uid } = await req.params;
    var result;
    const menu = new ServicesMenu({ unique_id: uid });

    if (uid) {
      const find = await menu.get();

      if (!find) {
        res.status(200).json({
          success: false,
          message: "data tidak ditemukan",
        });
        return;
      }

      result = find;
    } else {
      const find = await menu.getAll();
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

// update
MenuControllers.put(`/menu-update/:uid`, async (req, res) => {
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
      message: error.message,
    });
  }
});

// delete
MenuControllers.post(`/menu-delete/:uid`, async (req, res) => {
  try {
    const { uid } = await req.params;
    const menu = new ServicesMenu({ unique_id: uid });

    const hapus = await menu.delete();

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
      message: error.message,
    });
  }
});

export default MenuControllers;
