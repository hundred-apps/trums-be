import express from "express";
import CekUserAgent from "../../libs/CekUserAgent";
import { ServicesInventories } from "../../services/inventory_management/Inventories";
import { VerifyToken } from "../../libs/jwt";
import ps from "../../models/PrismaModel";
import { BaseResponse } from "../../libs/BaseRespon";
import { HelperDelete } from "../../helper/HelperDelete";
import { SendNotif } from "../../libs/handleNotification";
import UploadFile from "../../libs/HandleUpload";
import { DeleteFiles } from "../../libs/DeleteFiles";

const InventoriesControllers = express.Router();

// create
InventoriesControllers.post(`/inventories-create`, UploadFile.any("files"), VerifyToken(), async (req, res) => {
  const files = req.files || [];

  let savedFiles = files;

  try {
    var data = await req.body;
    const { result_token } = await req;

    data.created_by = result_token?.unique_id || "52c4608c2f126708211b9e0a60eaf050";

    const rootFiles = []; // files[i]

    for (const f of files) {
      let m;

      // files (tanpa index) → anggap index 0
      if (f.fieldname === "files") {
        const index = rootFiles.length;

        rootFiles.push({
          ...f,
          type: req.body.files?.[index]?.type || null,
        });

        continue;
      }

      // files[0], files[1], dst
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

    const inventory = new ServicesInventories(data);
    const upsert = await ps.$transaction(async (tx) => {
      return await inventory.upsert(tx);
    });

    // const Notif = await SendNotif({
    //   title: { id: "Inventories", en: "Inventories" },
    //   body: {
    //     id: upsert.action === "update" ? "Inventories diubah" : "Inventories dibuat",
    //     en: upsert.action === "update" ? "Inventories edited" : "Inventories created",
    //   },
    //   payload: upsert,
    //   sending: result_token,
    // });

    // if (!Notif.success) {
    //   throw new Error(`error notification  ${Notif.message}`);
    // }

    await BaseResponse(res, 201, req.result_token, upsert.message);
  } catch (error) {
    if (savedFiles && savedFiles?.length >= 1) {
      for (const filePath of savedFiles) {
        await DeleteFiles(filePath.filename);
      }
    }

    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
});

// read
InventoriesControllers.get(`/inventories-read/:uid?`, VerifyToken(), async (req, res) => {
  try {
    const { uid } = await req.params;
    const { page = 1, limit = 10 } = await req.query;
    const filter = await req.body;

    const data = {
      unique_id: uid,
      page,
      limit,
      filter,
    };

    const inventories = new ServicesInventories(data);
    var result;

    if (uid) {
      const find = await inventories.get();

      if (!find) {
        await BaseResponse(res, 404, req.result_token, result, false);

        return;
      }

      result = find;
    } else {
      const find = await inventories.getAll();
      result = find;
    }

    await BaseResponse(res, 200, req.result_token, result);
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
});

// delete
InventoriesControllers.post(`/inventories-delete`, VerifyToken(), async (req, res) => {
  try {
    var data = await req.body;
    const { result_token } = await req;

    const upsert = await ps.$transaction(async (tx) => {
      for (const e of data) {
        const hapusData = { unique_id: e, created_by: result_token?.unique_id };
        const hapus = await HelperDelete(tx, "inventories", hapusData);
      }
    });

    await BaseResponse(res, 201, req.result_token, false, "berhasil delete");
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
});

export default InventoriesControllers;
