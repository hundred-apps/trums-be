import express from "express";
import { BaseResponse } from "../libs/BaseRespon";
import { ServicesPeopleDevices } from "../services/PeopleDevices";
import ps from "../models/PrismaModel";

const PeopleDevicesControllers = express.Router();

// create
PeopleDevicesControllers.post(`/people-devices-create`, async (req, res) => {
  try {
    var data = await req.body;

    const PeopleDevices = await new ServicesPeopleDevices(data);

    const upsert = await ps.$transaction(async (tx) => {
      return await PeopleDevices.upsert(tx);
    });

    await BaseResponse(res, 201, req.result_token, upsert.message);
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message,
    });
  }
});

// read
PeopleDevicesControllers.get(`/people-devices-read/:uid?`, async (req, res) => {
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
    const PeopleDevices = await new ServicesPeopleDevices(data);

    if (uid) {
      const find = await PeopleDevices.get();

      if (!find) {
        return await BaseResponse(res, 404, req.result_token, result, "data tidak ditemukan", false);

        return;
      }

      result = find;
    } else {
      const find = await PeopleDevices.getAll();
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
PeopleDevicesControllers.post(`/people-devices-delete/:uid`, async (req, res) => {
  try {
    const { uid } = await req.params;
    const PeopleDevices = await new ServicesPeopleDevices({ unique_id: uid });

    const hapus = await PeopleDevices.delete();

    if (!hapus.success) {
      return await BaseResponse(res, 404, req.result_token, false, "data tidak ditemukan", false);
    }

    await BaseResponse(res, 201, req.result_token, false, "berhasil delete");
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message,
    });
  }
});

export default PeopleDevicesControllers;
