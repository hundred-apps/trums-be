import express from "express";
import { ServicesMenu } from "../services/Menu";
import { VerifyToken } from "../libs/jwt";
import LogModel from "../models/LogModel";
import { HandleLog } from "../services/Log";
import redisClient from "../config/redis";
import { BaseResponse } from "../libs/BaseRespon";

const LogsControllers = express.Router();

const model = LogModel;

// create
LogsControllers.post(`/logs-create`, VerifyToken(), async (req, res) => {
  try {
    var data = await req.body;

    const logs = new HandleLog(data);

    const create = await logs.upsert();

    res.status(201).json({
      success: true,
      message: "berhasil",
      data: create,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
});

// read
LogsControllers.get(`/logs-read/:uid?`, async (req, res) => {
  try {
    const { uid } = await req.params;
    var result;
    const logs = new HandleLog({ unique_id: uid });
    let iscache = false;

    if (uid) {
      const find = await logs.get();

      if (!find) {
        return await BaseResponse(res, 404, req.result_token, result, "data tidak ditemukan", false);

        return;
      }

      result = find;
    } else {
      const cache = await redisClient.get("logs");

      if (cache) {
        result = JSON.parse(cache);
        iscache = true;
      } else {
        const find = await logs.getAll();

        await redisClient.set("logs", JSON.stringify(find), { EX: 360 }); // Cache hasilnya selama 60 detik

        result = find;
        iscache = false;
      }
    }

    res.status(200).json({
      success: true,
      message: "berhasil",
      cache: iscache,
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
LogsControllers.put(`/logs-update/:uid`, async (req, res) => {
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
LogsControllers.post(`/logs-delete/:uid`, async (req, res) => {
  try {
    const { uid } = await req.params;
    const logs = new HandleLog({ unique_id: uid });

    const hapus = await logs.delete();

    if (!hapus.success) {
      return res.status(404).json({
        success: false,
        message: hapus.message,
      });
    }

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

export default LogsControllers;
