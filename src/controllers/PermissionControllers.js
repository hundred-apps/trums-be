import express from "express";
import PermissionModel from "../models/PermissionModel";
import { ServicePermissions } from "../services/Permission";
import { GenerateMd5 } from "../libs/HandleGenerate";
import { VerifyToken } from "../libs/jwt";
import { ServicesNotification } from "../libs/handleNotification";

const PermissionControllers = express.Router();

const model = PermissionModel;

// create
PermissionControllers.post(`/permission-create`, async (req, res) => {
  try {
    var data = await req.body;

    if (!data.unique_id) {
      const generateId = await GenerateMd5(`${data.permission_name}-${data.menu_id}`);
      data = { ...data, unique_id: generateId };
    }

    if (data.permission_name) {
      const slug = data.permission_name.toLowerCase().replace(/ /g, "_");
      data = { ...data, slug: slug };
    }

    const permission = new ServicePermissions(data);

    const insert = await permission.upsert();

    res.status(201).json({
      success: true,
      message: "berhasil",
      data: insert.message,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
});

// read
PermissionControllers.get(`/permission-read/:uid?`, async (req, res) => {
  try {
    const { uid } = await req.params;
    var result;
    const permission = new ServicePermissions({ unique_id: uid });

    if (uid) {
      const find = await permission.get();

      if (!find) {
        res.status(200).json({
          success: false,
          message: "data tidak ditemukan",
        });
        return;
      }

      result = find;
    } else {
      const find = await permission.getAll();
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

//test permission
PermissionControllers.get(`/test-permission/:uid`, VerifyToken("menu", "create_menu"), async (req, res) => {
  try {
    const { result_token } = await req;

    const dataNotif = {
      title: {
        id: "ini test",
        en: "this is test",
      },
      body: {
        id: "User permission Berhasil! ",
        en: "User permission Succeded!",
      },
      payload: result_token,
      member: [
        {
          lang: "id",
          fcm_token:
            "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJhcHBfbmFtZSI6Imdvb2Rqb2JfbGl0ZSIsInVzZXJfaWQiOjI0NCwicGxhdGZvcm0iOiJhbmRyb2lkIiwiZmNtX3Rva2VuIjoiZGlZM0psWktTZU9yamtOWGlOQVQ1ejpBUEE5MWJIUTFfeUQxTFBQX3pHVGRrbEJ3eDlzaUVDeDZVaE1oM01JOTBqb3ZiUThvbzJFYVpER2RyUVN0X05NSWF3aDFzMHl3TURmenZKdG5FYURwLUc1N0Q3dUM3Ny1QYTU1c0lubWhZNUtYYWpNNFAzR0tsdElsWHZ6emFvNmlZSHlfSVZRU0RQNiIsImlkZW50aWZpZXIiOiJPU00xLjE4MDIwMS4wMDciLCJpYXQiOjE3MjczMjg5MTUsImV4cCI6MTcyNzkzMzcxNX0.bvN4YrWCs-78z6Pjj1pPn2ab9fVfJ-csaEr_nBqwOC8",
        },
        // {
        //     "lang": "en",
        //     "fcm_token": "111fvIk-nKXQz6UH8JtgUUQOD:APA91bHLqDVOlo52-vGdIckCcWysPblGplV2zK0tzZbM0it2u6yjMKZ_0bVR1PARp_zUDtyorA3-96igCBLhxXnqisO44YmonLz2LWcFFGEihf9RYbgPcRYNBaWXufurdL4gqntCLMty"
        // },
        // {
        //     "lang": "id",
        //     "fcm_token": "111fvIk-nKXQz6UH8JtgUUQOD:APA91bHLqDVOlo52-vGdIckCcWysPblGplV2zK0tzZbM0it2u6yjMKZ_0bVR1PARp_zUDtyorA3-96igCBLhxXnqisO44YmonLz2LWcFFGEihf9RYbgPcRYNBaWXufurdL4gqntCLMty"
        // },
        // {
        //     // "lang": "ida",
        //     "fcm_token": "222fvIk-nKXQz6UH8JtgUUQOD:APA91bHLqDVOlo52-vGdIckCcWysPblGplV2zK0tzZbM0it2u6yjMKZ_0bVR1PARp_zUDtyorA3-96igCBLhxXnqisO44YmonLz2LWcFFGEihf9RYbgPcRYNBaWXufurdL4gqntCLMty"
        // }
      ],
    };

    const notif = new ServicesNotification(dataNotif);

    const send_notif = await notif.SendNotification();

    res.status(200).json({
      success: true,
      message: "berhasil",
      data: result_token,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
});

// update
PermissionControllers.put(`/permission-update/:uid`, async (req, res) => {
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
      message: error.message,
    });
  }
});

// delete
PermissionControllers.delete(`/permission-delete/:uid`, async (req, res) => {
  try {
    const { uid } = await req.params;

    const permission = new ServicePermissions({ unique_id: uid });

    const hapus = await permission.detele();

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
      message: error.message,
    });
  }
});

export default PermissionControllers;
