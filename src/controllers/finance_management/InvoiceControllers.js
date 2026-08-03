import express from "express";
import InvoicesModel from "../../models/finance_management/InvoicesModel";
import { ServiceInvoices } from "../../services/finance_management/Invoices";
import { VerifyToken } from "../../libs/jwt";
import UploadFile from "../../libs/HandleUpload";
import { BaseResponse } from "../../libs/BaseRespon";
import { HelperDelete } from "../../helper/HelperDelete";
import ps from "../../models/PrismaModel";
import { DeleteFiles } from "../../libs/DeleteFiles";
import { HelperSetupFiles } from "../../helper/HelperFiles";
import { sendWhatsappNotification } from "../../libs/SendNotificationWhatsapp";

const InvoiceControllers = express.Router();

// create
InvoiceControllers.post(`/invoice-create`, UploadFile.any("files"), VerifyToken(), async (req, res) => {
  const files = req.files || [];

  let savedFiles = files;
  try {
    var data = await req.body;
    const { result_token } = await req;

    data = { ...data, created_by: result_token?.unique_id || "52c4608c2f126708211b9e0a60eaf050" };

    const { rootFiles, itemFilesMap } = await HelperSetupFiles(files, req.body, ["invoice_items"]);
    data.files = rootFiles;

    data.invoice_items = (data.invoice_items || []).map((item, i) => ({
      ...item,
      files: itemFilesMap["invoice_items"]?.[i] || [],
    }));

    const invoice = await new ServiceInvoices(data);
    const upsert = await ps.$transaction(
      async (tx) => {
        return await invoice.upsert(tx);
      },
      {
        maxWait: 10000,
        timeout: 20000,
      },
    );

    if (upsert.success && upsert.notification) {
      upsert.message.requester = data.created_by;

      void sendWhatsappNotification("upload_faktur", upsert.message);
    }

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
InvoiceControllers.get(`/invoice-read/:uid?`, VerifyToken(), async (req, res) => {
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
    const invoice = await new ServiceInvoices(data);

    if (uid) {
      const find = await invoice.get();

      if (!find) {
        return await BaseResponse(res, 404, req.result_token, result, "data tidak ditemukan", false);

        return;
      }

      result = find;
    } else {
      const find = await invoice.getAll();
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
InvoiceControllers.post(`/invoice-delete`, VerifyToken(), async (req, res) => {
  try {
    var data = await req.body;
    const { result_token } = await req;

    const upsert = await ps.$transaction(async (tx) => {
      for (const e of data) {
        const hapusData = { unique_id: e, created_by: result_token?.unique_id };
        const hapus = await HelperDelete(tx, "invoices", hapusData, true);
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

export default InvoiceControllers;
