import express from "express";
import ps from "../../models/PrismaModel";
import AccountsModel from "../../models/finance_management/AccountsModel";
import { ServiceAccounts } from "../../services/finance_management/Accounts";
import { VerifyToken } from "../../libs/jwt";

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
        res.status(200).json({
          success: false,
          message: "data tidak ditemukan",
        });
        return;
      }

      result = find;
    } else {
      const find = await accounts.getAll();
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

// delete
AccountsControllers.post(`/account-delete`, VerifyToken(), async (req, res) => {
  try {
    const data = await req.body;

    for (const uid of data) {
      const account = await new ServiceAccounts({ unique_id: uid });

      const hapus = await account.delete();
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

export default AccountsControllers;
