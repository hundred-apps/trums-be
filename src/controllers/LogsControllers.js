import express from "express";
import { ServicesMenu } from "../services/Menu";
import { VerifyToken } from "../libs/jwt";
import LogModel from "../models/LogModel";
import { HandleLog } from "../services/Log";
// import redisClient from "../config/redis";
import { BaseResponse } from "../libs/BaseRespon";
import ps from "../models/PrismaModel";

const LogsControllers = express.Router();

const model = LogModel;

// create
LogsControllers.post(`/logs-create`, VerifyToken(), async (req, res) => {
  try {
    var data = await req.body;
    const { result_token } = await req;

    data = { ...data, created_by: result_token?.unique_id || "52c4608c2f126708211b9e0a60eaf050" };

    const upsert = await ps.$transaction(async (tx) => {
      const logs = new HandleLog(data);

      return await logs.upsert(tx);
    });

    res.status(201).json({
      success: true,
      message: "berhasil",
      data: upsert,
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
    let iscache = false;
    const { page = 1, limit = 10 } = req.query;
    const filter = req.body;

    const data = {
      unique_id: uid,
      page,
      limit,
      filter,
    };

    const logs = new HandleLog(data);

    if (uid) {
      const find = await logs.get();

      if (!find) {
        return await BaseResponse(res, 404, req.result_token, result, "data tidak ditemukan", false);

        return;
      }

      result = find;
    } else {
      const find = await logs.getAll();
      result = find;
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

// delete
LogsControllers.post(`/logs-delete/:uid`, async (req, res) => {
  try {
    const data = await req.body;

    for (const uid of data) {
      const logs = new HandleLog({ unique_id: uid });

      const hapus = await logs.delete();
    }

    await BaseResponse(res, 201, req.result_token, false, "berhasil delete");
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
});

export default LogsControllers;
