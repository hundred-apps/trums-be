import express from "express";
import ps from "../../models/PrismaModel";
import AccountsModel from "../../models/finance_management/AccountsModel";
import { ServiceAccounts } from "../../services/finance_management/Accounts";
import { VerifyToken } from "../../libs/jwt";
import { BaseResponse } from "../../libs/BaseRespon";
import { HelperDelete } from "../../helper/HelperDelete";

const AccountsControllers = express.Router();

const model = AccountsModel;

// create
AccountsControllers.post(`/account-create`, VerifyToken(), async (req, res) => {
  try {
    var data = await req.body;
    const { result_token } = await req;

    data = { ...data, created_by: result_token?.unique_id || "52c4608c2f126708211b9e0a60eaf050" };

    const accounts = await new ServiceAccounts(data);
    const upsert = await ps.$transaction(async (tx) => {
      return await accounts.upsert(tx);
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
AccountsControllers.get(`/account-read/:uid?`, VerifyToken(), async (req, res) => {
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
    const accounts = await new ServiceAccounts(data);

    if (uid) {
      const find = await accounts.get();

      if (!find) {
        return await BaseResponse(res, 404, req.result_token, result, "data tidak ditemukan", false);

        return;
      }

      result = find;
    } else {
      const find = await accounts.getAll();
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

// list
AccountsControllers.post(`/account-list`, VerifyToken(), async (req, res) => {
  try {
    const { offset = 1, limit = 10 } = req.body;

    const skip = (offset - 1) * limit;
    const take = Number(limit);

    const [find, totalData] = await Promise.all([
      model.findMany({
        where: {
          parent_id: null,
        },
        include: {
          children: true,
        },
        skip,
        take,
      }),
      model.count({
        where: {
          parent_id: null,
        },
      }),
    ]);

    const totalPage = Math.ceil(totalData / limit);

    const extra = {
      current_page: +offset,
      total_page: Math.ceil(totalData / +limit),
      total_data: totalData,
    };

    await BaseResponse(res, 201, req.result_token, find, "berhasil", true, extra);
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message,
    });
  }
});

// delete
AccountsControllers.post(`/account-delete`, VerifyToken(), async (req, res) => {
  try {
    var data = await req.body;
    const { result_token } = await req;

    const upsert = await ps.$transaction(async (tx) => {
      for (const e of data) {
        const hapusData = { unique_id: e, created_by: result_token?.unique_id };
        const hapus = await HelperDelete(tx, "accounts", hapusData);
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

export default AccountsControllers;
