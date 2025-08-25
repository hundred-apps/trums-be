import express from "express";
import { VerifyToken } from "../libs/jwt";
import ps from "../models/PrismaModel";
import { ServicePricetagItem } from "../services/PricetagItem";
import PriceTagItemModel from "../models/PriceTagItemModel";
import cleanObject from "../libs/CleanObject";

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
      const cleanData = await cleanObject(data);
      let pricetagConditions = {};

      if (cleanData.owner_id) pricetagConditions.owner_id = cleanData.owner_id;
      if (cleanData.date) {
        pricetagConditions.start_date = { lte: cleanData.date };
        pricetagConditions.end_date = { gte: cleanData.date };
      }

      const items = await PriceTagItemModel.findMany({
        where: {
          catalogue_id: data.catalogue_id,
          pricetag: pricetagConditions,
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
      delete cleanData.catalogue_id;

      const operatorFunctions = {
        is_equal: (a, b) => a == b,
        greater_than: (a, b) => a >= b,
        less_than: (a, b) => a <= b,
        is_not: (a, b) => a != b,
      };

      let bestMatch = [];

      if (items.length > 0) {
        for (const item of items) {
          const conditions = item.pricetag.pricetag_condition;
          let trueConditionCount = 0;

          for (const dbCond of conditions) {
            const { operation, variable, value } = {
              operation: dbCond.operation_pricetag.name,
              variable: dbCond.variable_pricetag.name,
              value: dbCond.value,
            };

            let conditionResult = false;

            // Handle different variable cases
            if (variable === "item_quantity" && cleanData.quantity) {
              conditionResult = operatorFunctions[operation](cleanData.quantity, value);
            } else if (variable === "location" && cleanData.location) {
              conditionResult = operatorFunctions[operation](cleanData.location, value);
              conditionResult = operation === "is_not" ? false : conditionResult;
            } else if (variable === "contact" && cleanData.contact) {
              conditionResult = operatorFunctions[operation](cleanData.contact, value);
              conditionResult = operation === "is_not" ? false : conditionResult;
            }

            if (conditionResult) {
              trueConditionCount++;
            }
          }

          // Handle best match results
          if (trueConditionCount >= 1) {
            bestMatch.push({
              item: item,
              trueCount: trueConditionCount,
            });
          } else {
            bestMatch = [];
          }

          // Determine the final result
          if (bestMatch.length > 0) {
            result =
              bestMatch.length > 1
                ? [...bestMatch].sort((a, b) => b.trueCount - a.trueCount)[0].item
                : bestMatch[0].item;
          }
        }
      } else {
        result = [];
      }

      // Return response
      if (!result || result.length === 0) {
        return res.status(400).json({
          success: false,
          message: "Data tidak ditemukan",
        });
      }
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
