import express from "express";
import BudgetsModel from "../../models/finance_management/Budgets";
import { ServiceBudgets } from "../../services/finance_management/Budgets";
import { VerifyToken } from "../../libs/jwt";

const BudgetControllers = express.Router();

const model = BudgetsModel;

// create
BudgetControllers.post(`/budgets-create`, VerifyToken(), async (req, res) => {
  try {
    var data = await req.body;
    const { result_token } = await req;

    data = { ...data, created_by: result_token?.unique_id || "52c4608c2f126708211b9e0a60eaf050" };

    const budgets = await new ServiceBudgets(data);
    const upsert = await budgets.upsert();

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
BudgetControllers.get(`/budgets-read/:uid?`, VerifyToken(), async (req, res) => {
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
    const budgets = await new ServiceBudgets(data);

    if (uid) {
      const find = await budgets.get();

      if (!find) {
        res.status(200).json({
          success: false,
          message: "data tidak ditemukan",
        });
        return;
      }

      result = find;
    } else {
      const find = await budgets.getAll();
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
BudgetControllers.post(`/budgets-delete`, VerifyToken(), async (req, res) => {
  try {
    const data = await req.body;

    for (const uid of data) {
      const budget = await new ServiceBudgets({ unique_id: uid });

      const hapus = await budget.delete();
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

export default BudgetControllers;
