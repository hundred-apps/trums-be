import express from "express";
import { GenerateString, GenerateUniqueCode } from "../../libs/HandleGenerate";
import { ServicesContacts } from "../../services/sales/Contracts";

const ContractsControllers = express.Router();

// create
ContractsControllers.post(`/contracts-create`, async (req, res) => {
  try {
    var data = await req.body;
    const { result_token } = await req;
    data = { ...data, created_by: result_token?.unique_id || "6e4de569e4c7e869ea3a9c9de128148a" };

    if (!data.unique_id) {
      const Ucode = await GenerateUniqueCode("CONTRACT");
      const generateId = await GenerateString();
      data = { ...data, unique_id: generateId, unique_code: Ucode };
    }

    const contracts = new ServicesContacts(data);

    const upsert = await contracts.upsert();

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
ContractsControllers.get(`/contracts-read/:uid?`, async (req, res) => {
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

    const contract = new ServicesContacts(data);
    var result;

    if (uid) {
      const find = await contract.get();

      if (!find) {
        res.status(404).json({
          success: false,
          message: "data tidak ditemukan",
        });
        return;
      }

      result = find;
    } else {
      const find = await contract.getAll();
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
ContractsControllers.put(`/contracts-update/:uid`, async (req, res) => {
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
ContractsControllers.delete(`/contracts-delete/:uid`, async (req, res) => {
  try {
    const { uid } = await req.params;

    const contracts = new ServicesContacts({ unique_id: uid });

    const hapus = await contracts.delete();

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

export default ContractsControllers;
