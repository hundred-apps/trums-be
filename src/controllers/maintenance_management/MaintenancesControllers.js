import express from "express";
import { GenerateMd5 } from "../../libs/HandleGenerate";
import { ServicesMaintenances } from "../../services/maintenances_management/Maintenances";
import MaintenancesModel from "../../models/maintenances/Maintenances";

const MaintenancesControllers = express.Router();

// create
MaintenancesControllers.post(`/maintenances-create`, async (req, res) => {
  try {
    var data = await req.body;
    const { result_token } = await req;
    data = { ...data, created_by: result_token?.unique_id || "6e4de569e4c7e869ea3a9c9de128148a" };

    if (!data.unique_id) {
      const find = await MaintenancesModel.findMany();

      // Hitung kode baru berdasarkan jumlah yang ditemukan + 1
      const nextCodeNumber = find.length + 1;

      // Gunakan padStart untuk menambahkan angka nol di depan jika diperlukan
      const uCode = `MAINTENANCE ${nextCodeNumber.toString().padStart(4, "0")}`;

      data = { ...data, unique_code: uCode };

      const generateId = await GenerateMd5(`${data.unique_code}`);
      data = { ...data, unique_id: generateId };
    }

    const maintenances = new ServicesMaintenances(data);

    const upsert = await maintenances.upsert();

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
MaintenancesControllers.get(`/maintenances-read/:uid?`, async (req, res) => {
  try {
    const { uid } = await req.params;
    const inspection = new ServicesMaintenances({ unique_id: uid });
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

      find.catalogue = find.inspection_item?.inventories?.catalogue ?? null;
      delete find.inspection_item;
      result = find;
    } else {
      const find = await inspection.getAll();

      for (const e of find) {
        e.catalogue = e.inspection_item?.inventories?.catalogue ?? null;
        delete e.inspection_item;
      }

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
MaintenancesControllers.put(`/maintenances-update/:uid`, async (req, res) => {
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
MaintenancesControllers.delete(`/maintenances-delete/:uid`, async (req, res) => {
  try {
    const { uid } = await req.params;
    const inspection = new ServicesMaintenances({ unique_id: uid });

    const hapus = await inspection.delete();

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

export default MaintenancesControllers;
