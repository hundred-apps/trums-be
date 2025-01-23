import express from "express";
import DepartementsModel from "../models/DepartementsModel";
import { ServicesDepartements } from "../services/human_capital/Departements";
import { GenerateMd5 } from "../libs/HandleGenerate";
import CekUserAgent from "../libs/CekUserAgent";

const DepartementsControllers = express.Router();

const model = DepartementsModel;

// create
DepartementsControllers.post(`/departement-create`, async (req, res) => {
  try {
    var data = await req.body;
    // Jika request datang dari browser, generate unique_id
    if (!data.unique_id) {
      const generateId = await GenerateMd5(`${data.unique_code}`);
      data = { ...data, unique_id: generateId };
    }

    data = { ...data, created_by: result_token?.unique_id || "6e4de569e4c7e869ea3a9c9de128148a" };

    const departement = new ServicesDepartements(data);
    const upsert = await departement.upsert();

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
DepartementsControllers.get(`/departement-read/:uid?`, async (req, res) => {
  try {
    const { uid } = await req.params;
    const departement = new ServicesDepartements({ unique_id: uid });
    var result;

    if (uid) {
      const find = await departement.get();

      if (!find) {
        res.status(200).json({
          success: false,
          message: "data tidak ditemukan",
        });
        return;
      }

      result = find;
    } else {
      const find = await departement.getAll();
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
DepartementsControllers.put(`/departement-update/:uid`, async (req, res) => {
  try {
    const { uid } = await req.params;
    const data = await req.body;

    const update = await model.update({
      where: {
        id: uid,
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
DepartementsControllers.delete(`/departement-delete/:uid`, async (req, res) => {
  try {
    const { uid } = await req.params;

    const departement = new ServicesDepartements({ unique_id: uid });

    const hapus = await departement.delete();

    if (!hapus.success) {
      return res.status(404).json({
        success: false,
        message: hapus.message,
      });
    }

    res.status(200).json({
      success: true,
      message: "berhasil delete ",
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
});

export default DepartementsControllers;
