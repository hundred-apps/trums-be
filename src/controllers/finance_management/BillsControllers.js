import express from "express";
import BillsModel from "../../models/finance_management/BillsModel";
import { ServiceBills } from "../../services/finance_management/Bills";
import ProcessSync from "../../libs/ReadSync";

const BillsControllers = express.Router();

const model = BillsModel;

// create
BillsControllers.post(`/bills-create`, async (req, res) => {
  try {
    var data = await req.body;
    const { result_token } = await req;

    data = { ...data, created_by: result_token?.unique_id || "52c4608c2f126708211b9e0a60eaf050" };

    const bills = await new ServiceBills(data);
    const upsert = await bills.upsert();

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
BillsControllers.get(`/bills-read/:uid?`, async (req, res) => {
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
    const bills = await new ServiceBills(data);

    if (uid) {
      const find = await bills.get();

      if (!find) {
        res.status(200).json({
          success: false,
          message: "data tidak ditemukan",
        });
        return;
      }

      for (const e of find.bill_item) {
        const sync = await ProcessSync("catalogue", e.catalogue_id, e.catalogue_version, e);
      }

      result = find;
    } else {
      const find = await bills.getAll();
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
BillsControllers.put(`/bills-update/:uid`, async (req, res) => {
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
BillsControllers.delete(`/bills-delete/:uid`, async (req, res) => {
  try {
    const { uid } = await req.params;
    const bills = await new ServiceBills({ unique_id: uid });

    const hapus = await bills.delete();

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

export default BillsControllers;
