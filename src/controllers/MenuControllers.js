import express from "express";
import MenuModel from "../models/MenuModel";
import { ServicesMenu } from "../services/Menu";
import { GenerateMd5 } from "../libs/HandleGenerate";

const MenuControllers = express.Router();

const model = MenuModel;

// create
MenuControllers.post(`/menu-create`, async (req, res) => {
  try {
    var data = await req.body;
    data = { ...data, created_by: "6e4de569e4c7e869ea3a9c9de128148a" };

    if (!data.unique_id) {
      const generateId = await GenerateMd5(`${data.unique_code}`);
      data = { ...data, unique_id: generateId };
    }

    const menu = new ServicesMenu(data);

    const create = await menu.upsert();

    res.status(201).json({
      success: true,
      message: "berhasil",
      data: create,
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
MenuControllers.delete(`/menu-delete/:uid`, async (req, res) => {
  try {
    const { uid } = await req.params;
    const menu = new ServicesMenu({ unique_id: uid });

    const hapus = await menu.detele();

    if (!hapus.success) {
      return res.status(404).json({
        success: false,
        message: hapus.message,
      });
    }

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

export default MenuControllers;
