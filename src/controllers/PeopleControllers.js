import express from "express";
import PeopleModel from "../models/PeopleModel";
import { ServicesPeople } from "../services/human_capital/People";

const PeopleControllers = express.Router();

const model = PeopleModel;

// create
PeopleControllers.post(`/people-create`, async (req, res) => {
  try {
    var data = await req.body;

    data = { ...data, created_by: 3 };

    const people = new ServicesPeople(data);

    const create = await people.upsert();

    res.status(201).json({
      success: true,
      message: "berhasil",
      token: create.token,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message,
    });
  }
});

// login
PeopleControllers.post(`/people-login`, async (req, res) => {
  try {
    var data = await req.body;

    const people = new ServicesPeople(data);

    const create = await people.login();

    if (!create.success) {
      return res.status(404).json({
        success: false,
        message: create.message,
      });
    }

    res.status(201).json({
      success: true,
      message: "berhasil",
      token: create.token,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message,
    });
  }
});

// read
PeopleControllers.get(`/people-read/:uid?`, async (req, res) => {
  try {
    const { uid } = await req.params;
    const people = new ServicesPeople({ unique_code: uid });

    var result;

    if (uid) {
      const find = await people.get();
      if (!find) {
        return res.status(404).json({
          success: false,
          message: "data tidak ditemukan",
        });
      }

      result = find;
    } else {
      const find = await people.getAll();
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
PeopleControllers.put(`/people-update/:uid`, async (req, res) => {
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
      error: error.message,
    });
  }
});

// delete
PeopleControllers.delete(`/people-delete/:uid`, async (req, res) => {
  try {
    const { uid } = await req.params;

    const people = new ServicesPeople({ unique_code: uid });

    const hapus = await people.detele();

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

export default PeopleControllers;
