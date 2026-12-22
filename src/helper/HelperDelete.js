import { HandleLog } from "../services/Log";
import { HelperDeleteFiles } from "./HelperFiles";
import { syncToElastic } from "./SycnElasticSearch";
// import { syncToElastic } from "./SycnElasticSearch";

export const HelperDelete = async (tx, table, data, include = []) => {
  var includeOptions = {};

  if (include && include.length > 0) {
    include.forEach((inc) => {
      includeOptions[inc] = true;
    });
  }

  const find = await tx[table].findUnique({
    where: {
      unique_id: data.unique_id,
    },
    include: { ...includeOptions },
  });

  if (!find) {
    throw new Error(`data ${table} ${data.unique_id} tidak ditemukan`);
  }

  const hapus = await tx[table].delete({
    where: {
      unique_id: find.unique_id,
    },
    include: { ...includeOptions },
  });

  const DeleteFiles = await HelperDeleteFiles(table, find.unique_id, tx);

  // insert log
  const dataLog = {
    dataLog: hapus,
    reference: table,
    action: "delete",
    created_by: data.created_by,
  };

  const log = await new HandleLog(dataLog);
  const insertLog = await log.create(tx.logs);

  if (!insertLog.success) {
    throw new Error(insertLog.message);
  }

  const elasticTables = new Set([
    "catalogues",
    "contacts",
    "inquiries",
    "item_request",
    "address",
    "canvassing",
    "canvassing_item",
    "pricetag",
    "pricetag_item",
    "purchase_order",
    "purchase_order_item",
  ]);

  if (elasticTables.has(table)) {
    var related = {};
    if (table === "purchase_order") {
      related = {
        relatedItems: "purchase_order_item",
      };
    } else if (table === "pricetag") {
      related = {
        relatedItems: "pricetag_item",
      };
    } else if (table === "canvassing") {
      related = {
        relatedItems: "canvassing_item",
      };
    } else if (table === "inquiries") {
      related = {
        relatedItems: "item_request",
      };
    }

    void syncToElastic(table, "delete", hapus, related);
  }

  return {
    success: true,
    message: hapus,
  };
};
