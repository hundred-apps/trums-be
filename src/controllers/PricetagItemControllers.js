import express from "express";
import { VerifyToken } from "../libs/jwt";
import ps from "../models/PrismaModel";
import { ServicePricetagItem } from "../services/PricetagItem";
import PriceTagItemModel from "../models/PriceTagItemModel";
import { GenerateDate } from "../libs/HandleGenerate";

const PricetagItemControllers = express.Router();

// create
PricetagItemControllers.post(`/pricetag-item-create`, VerifyToken(), async (req, res) => {
  try {
    var data = await req.body;

    const PricetagItem = await new ServicePricetagItem(data);
    const upsert = await ps.$transaction(async (tx) => {
      return await PricetagItem.upsert(tx);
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
PricetagItemControllers.post(`/pricetag-item-read/:uid?`, VerifyToken(), async (req, res) => {
  try {
    const { uid } = await req.params;
    const data = req.body;

    var result;

    if (uid) {
      const find = await new ServicePricetagItem({ unique_id: uid }).get();

      result = find;
    } else {
      const items = await PriceTagItemModel.findMany({
        where: {
          catalogue_id: data.catalogue_id,
        },
        include: {
          pricetag: {
            include: {
              pricetag_condition: {
                include: {
                  variable_pricetag: true,
                  operation_pricetag: true,
                },
              },
            },
          },
        },
      });

      const filteredItems = items.filter((item) => {
        const conditions = item.pricetag.pricetag_condition;

        return data.condition.some((filterCond) => {
          return conditions.some((dbCond) => {
            const variableMatch = filterCond.variable ? dbCond.variable_pricetag?.name === filterCond.variable : true;
            const valueMatch = dbCond.value === filterCond.value;
            const operatorMatch = filterCond.operator ? dbCond.operation_pricetag?.name === filterCond.operator : true;
            // const lengthCondition = item.pricetag.pricetag_condition.length === data.condition.length;

            return variableMatch && valueMatch && operatorMatch;
          });
        });
      });

      const sortedByConditionCount = [...filteredItems].sort((a, b) => {
        return b.pricetag.pricetag_condition.length - a.pricetag.pricetag_condition.length;
      });

      result = sortedByConditionCount[0];
    }

    if (!result) {
      return res.status(400).json({
        success: false,
        message: "data tidak ditemukan",
      });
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
PricetagItemControllers.post(`/pricetag-item-delete`, VerifyToken(), async (req, res) => {
  try {
    const data = await req.body;

    for (const uid of data) {
      const PricetagItem = await new ServicePricetagItem({ unique_id: uid });

      const hapus = await PricetagItem.delete();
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

export default PricetagItemControllers;
