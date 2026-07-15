import express from "express";
import ContactModel from "../models/ContactModel";
import { ServiceContact } from "../services/Contact";
import { VerifyToken } from "../libs/jwt";
import ps from "../models/PrismaModel";
import { BaseResponse } from "../libs/BaseRespon";
import { HelperDelete } from "../helper/HelperDelete";
import InvoicesModel from "../models/finance_management/InvoicesModel";
import LogModel from "../models/LogModel";
import { getInvoicePaymentDuration } from "../helper/HelperContact";
import { syncToElastic } from "../helper/SycnElasticSearch";
import { DeleteFiles } from "../libs/DeleteFiles";
import UploadFile from "../libs/HandleUpload";

const ContactControllers = express.Router();

const model = ContactModel;

// create
ContactControllers.post(`/contact-create`, UploadFile.any("files"), VerifyToken(), async (req, res) => {
  const files = req.files || [];

  let savedFiles = files;

  try {
    var data = await req.body;
    const { result_token } = await req;

    data = { ...data, created_by: result_token?.unique_id || "52c4608c2f126708211b9e0a60eaf050" };

    const rootFiles = [];

    for (const f of files) {
      let m;

      if (f.fieldname === "files") {
        rootFiles.push({
          ...f,
          type: req.body.files?.[index]?.type || null,
        });
        continue;
      }

      m = f.fieldname.match(/^files\[(\d+)\]$/);
      if (m) {
        const index = Number(m[1]);

        rootFiles[index] = {
          ...f,
          type: req.body.files?.[index]?.type || null,
        };
        continue;
      }
    }

    data.files = rootFiles;

    const contact = await new ServiceContact(data);

    const upsert = await ps.$transaction(async (tx) => {
      return await contact.upsert(tx);
    });

    void syncToElastic("contacts", "add", upsert.message);

    await BaseResponse(res, 201, req.result_token, upsert.message);
  } catch (error) {
    if (savedFiles && savedFiles?.length >= 1) {
      for (const filePath of savedFiles) {
        await DeleteFiles(filePath.filename);
      }
    }

    res.status(500).json({
      success: false,
      error: error.message,
    });
  }
});

// read
ContactControllers.get(`/contact-read/:uid?`, VerifyToken(), async (req, res) => {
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
    const contact = await new ServiceContact(data);

    if (uid) {
      const find = await contact.get();

      if (!find) {
        return await BaseResponse(res, 404, req.result_token, result, "data tidak ditemukan", false);
      }

      result = find;
    } else {
      const find = await contact.getAll();
      result = find;
    }

    await BaseResponse(res, 200, req.result_token, result);
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message,
    });
  }
});

// read
ContactControllers.get(`/contact-paid-read/:uid?`, VerifyToken(), async (req, res) => {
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

    var result, AverageDuration;
    const contact = await new ServiceContact(data);
    const invoicesWithDuration = []; // tampung invoice + lama_bayar

    if (uid) {
      const find = await ContactModel.findUnique({
        where: { unique_id: uid },
      });

      if (!find) {
        return await BaseResponse(res, 404, req.result_token, result, "data tidak ditemukan", false);
      }

      const paymentDuration = await getInvoicePaymentDuration(find);

      result = {
        total_invoices_nominal: paymentDuration.total_invoice_nominal,
        average_payment_duration: paymentDuration.average_duration,
        total_paid_nominal: paymentDuration.total_paid_invoices,
        total_unpaid_invoices: paymentDuration.total_unpaid_invoices,
        oldest_unpaid_aging_days: paymentDuration.oldest_unpaid_aging_days,
        newest_unpaid_aging_days: paymentDuration.newest_unpaid_aging_days,
        total_unpaid_nominal: paymentDuration.total_unpaid_nominal,
        unpaid_invoices: paymentDuration.unpaid_invoices,
        data: paymentDuration.invoices,
      };
    } else {
      const find = await contact.getAll();
      result = find;
    }

    await BaseResponse(res, 200, req.result_token, result);
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message,
    });
  }
});

// delete
ContactControllers.post(`/contact-delete`, VerifyToken(), async (req, res) => {
  try {
    var data = await req.body;
    const { result_token } = await req;

    const upsert = await ps.$transaction(async (tx) => {
      for (const e of data) {
        const hapusData = { unique_id: e, created_by: result_token?.unique_id };

        const hapus = await HelperDelete(tx, "contacts", hapusData);
      }
    });

    await BaseResponse(res, 201, req.result_token, false, "berhasil delete");
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message,
    });
  }
});

export default ContactControllers;
