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

      const operatorFunctions = {
        is_equal: (a, b) => a == b,
        greater_than: (a, b) => a >= b,
        less_than: (a, b) => a <= b,
        is_not: (a, b) => a != b,
      };

      const cleanData = await cleanObject(data);

      let bestMatch = null;
      let maxTrueConditions = -1;

      for (const item of items) {
        const conditions = item.pricetag.pricetag_condition;
        let trueConditionCount = 0;

        for (const dbCond of conditions) {
          const operation = dbCond.operation_pricetag.name;
          const variable = dbCond.variable_pricetag.name;
          const value = dbCond.value;
          let conditionResult = false;

          // console.log({
          //   oper
          // });

          // handle item_quantity
          if (cleanData.quantity != null && variable === "item_quantity") {
            conditionResult = operatorFunctions[operation](cleanData.quantity, value);
          }
          // handle location
          else if (cleanData.location != null && variable === "location") {
            conditionResult = operatorFunctions[operation](cleanData.location, value);

            // handle jika is_not dianggap false
            if (conditionResult && operation === "is_not") {
              conditionResult = false;
            }
          }
          // handle contact
          else if (cleanData.contact != null && variable === "contact") {
            conditionResult = operatorFunctions[operation](cleanData.contact, value);

            // handle jika is_not dianggap false
            if (conditionResult && operation === "is_not") {
              conditionResult = false;
            }
          }

          if (conditionResult) {
            trueConditionCount++;
          }
        }

        // Jika item ini memiliki lebih banyak kondisi yang terpenuhi
        if (trueConditionCount > maxTrueConditions) {
          maxTrueConditions = trueConditionCount;
          bestMatch = {
            item: item,
            trueCount: trueConditionCount,
          };
        }
      }

      throw new Error("stop");

      //   const sortedByConditionCount = [...filteredItems].sort((a, b) => {
      //     return b.pricetag.pricetag_condition.length - a.pricetag.pricetag_condition.length;
      //   });

      //   result = sortedByConditionCount[0];
      // }

      // if (!result) {
      //   return res.status(400).json({
      //     success: false,
      //     message: "data tidak ditemukan",
      //   });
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
