import express from "express";
import { GenerateMd5 } from "../../libs/HandleGenerate";
import { ServicesInquiries } from "../../services/inventory_management/Inquiries";
import { ServicesInspection } from "../../services/maintenances_management/Inspection";

const InspectionControllers = express.Router();

// create
InspectionControllers.post(`/inspection-create`, async (req, res) => {
  try {
    var data = await req.body;
    const { result_token } = await req;
    data = { ...data, created_by: "6e4de569e4c7e869ea3a9c9de128148a" };

    // Jika request datang dari browser, generate unique_id
    if (!data.unique_id) {
      const generateId = await GenerateMd5(`${data.unique_code}`);
      data = { ...data, unique_id: generateId };
    }

    const inpection = new ServicesInspection(data);

    await inpection.upsert();

    res.status(201).json({
      success: true,
      message: "berhasil",
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
});

// read
InspectionControllers.get(`/inspection-read/:uid?`, async (req, res) => {
  try {
    const { uid } = await req.params;
    const inspection = new ServicesInspection({ unique_id: uid });
    var result;

    if (uid) {
      const find = await inspection.get();

      if (!find) {
        res.status(404).json({
          success: false,
          message: "data tidak ditemukan",
        });
        return;
      }

      result = find;
    } else {
      const find = await inspection.getAll();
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
InspectionControllers.put(`/inspection-update/:uid`, async (req, res) => {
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
InspectionControllers.delete(`/inspection-delete/:uid`, async (req, res) => {
  try {
    const { uid } = await req.params;
    const inspection = new ServicesInspection({ unique_id: uid });

    const hapus = await inspection.detele();

    if (!hapus.success) {
      res.status(404).json({
        success: false,
        message: "data tidak ditemukan",
      });
      return;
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

export default InspectionControllers;
