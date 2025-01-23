import express from "express";
import ContactModel from "../models/ContactModel";
import { ServiceContact } from "../services/Contact";
import { GenerateDate, GenerateMd5 } from "../libs/HandleGenerate";

const ContactControllers = express.Router();

const model = ContactModel;

// create
ContactControllers.post(`/contact-create`, async (req, res) => {
  try {
    var data = await req.body;
    var date = await GenerateDate();
    const { result_token } = await req;

    data = { ...data, created_by: result_token?.unique_id || "6e4de569e4c7e869ea3a9c9de128148a" };

    if (!data.unique_id) {
      const generateId = await GenerateMd5(`${data.name}-${date}`);
      data = { ...data, unique_id: generateId };
    }

    const contact = await new ServiceContact(data);
    const upsert = await contact.upsert();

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
ContactControllers.get(`/contact-read/:uid?`, async (req, res) => {
  try {
    const { uid } = await req.params;
    var result;
    const contact = await new ServiceContact({ unique_id: uid });

    if (uid) {
      const find = await contact.get();

      if (!find) {
        res.status(200).json({
          success: false,
          message: "data tidak ditemukan",
        });
        return;
      }

      result = find;
    } else {
      const find = await contact.getAll();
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
ContactControllers.put(`/contact-update/:uid`, async (req, res) => {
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
ContactControllers.delete(`/contact-delete/:uid`, async (req, res) => {
  try {
    const { uid } = await req.params;
    const contact = await new ServiceContact({ unique_id: uid });

    const hapus = await contact.detele();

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

export default ContactControllers;
