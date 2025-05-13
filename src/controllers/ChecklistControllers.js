import express from "express";
import { VerifyToken } from "../libs/jwt";
import { ServiceChecklist } from "../services/Checklist";

const ChecklistControllers = express.Router();

// create
ChecklistControllers.post(`/checklist-create`, VerifyToken(), async (req, res) => {
  try {
    let data = await req.body;
    const { result_token } = await req;

    // data = { ...data, created_by: result_token?.unique_id || "52c4608c2f126708211b9e0a60eaf050" };

    const checklist = new ServiceChecklist(data);
    const create = await checklist.upsert();

    res.status(201).json({
      success: true,
      message: "berhasil",
      data: create.message,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message,
    });
  }
});

// read
ChecklistControllers.get(`/checklist-read/:uid?`, VerifyToken(), async (req, res) => {
  try {
    const { uid } = await req.params;
    const { page = 1, limit = 10 } = req.query;
    const filter = req.body;

    const data = {
      id: +uid,
      page,
      limit,
      filter,
    };

    var result;
    const checklist = new ServiceChecklist(data);

    if (uid) {
      const find = await checklist.get();

      if (!find) {
        res.status(200).json({
          success: false,
          message: "data tidak ditemukan",
        });
        return;
      }

      result = find;
    } else {
      const find = await checklist.getAll();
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
ChecklistControllers.post(`/checklist-delete`, VerifyToken(), async (req, res) => {
  try {
    const data = await req.body;

    for (const e of data) {
      const checklist = new ServiceChecklist({ id: +e });
      const hapus = await checklist.delete();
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

export default ChecklistControllers;
