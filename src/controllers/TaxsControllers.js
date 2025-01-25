import express from "express";
import { GenerateString } from "../libs/HandleGenerate";
import TaxsModel from "../models/TaxsModel";
import { ServiceTaxs } from "../services/Taxs";

const TaxsControllers = express.Router();

const model = TaxsModel;

// create
TaxsControllers.post(`/taxs-create`, async (req, res) => {
  try {
    var data = await req.body;
    const { result_token } = await req;

    data = { ...data, created_by: result_token?.unique_id || "6e4de569e4c7e869ea3a9c9de128148a" };

    if (!data.unique_id) {
      const generateId = await GenerateString();
      data = { ...data, unique_id: generateId };
    }

    const taxs = await new ServiceTaxs(data);
    const upsert = await taxs.upsert();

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
TaxsControllers.get(`/taxs-read/:uid?`, async (req, res) => {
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
    const taxs = await new ServiceTaxs(data);

    if (uid) {
      const find = await taxs.get();

      if (!find) {
        res.status(200).json({
          success: false,
          message: "data tidak ditemukan",
        });
        return;
      }

      result = find;
    } else {
      const find = await taxs.getAll();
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

// update
TaxsControllers.put(`/taxs-update/:uid`, async (req, res) => {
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
      error: error.message,
    });
  }
});

// delete
TaxsControllers.delete(`/taxs-delete/:uid`, async (req, res) => {
  try {
    const { uid } = await req.params;
    const taxs = await new ServiceTaxs({ unique_id: uid });

    const hapus = await taxs.delete();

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
      error: error.message,
    });
  }
});

export default TaxsControllers;
