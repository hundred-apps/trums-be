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

  // if (table === "pricetag") {
  //   if (find.pricetag_item && find.pricetag_item.length > 0) {
  //     for (const e of find.pricetag_item) {
  //       const sync = await syncToElastic({
  //         tx: tx,
  //         index: "pricetag_item",
  //         action: "delete",
  //         id: e.unique_id,
  //       });
  //     }
  //   }
  // } else if (table === "pricetag_item") {
  //   const sync = await syncToElastic({
  //     tx: tx,
  //     index: "pricetag_item",
  //     action: "delete",
  //     id: find.unique_id,
  //   });
  // } else if (table === "catalogues") {
  //   const sync = await syncToElastic({
  //     tx: tx,
  //     index: "catalogues",
  //     action: "delete",
  //     id: find.unique_id,
  //   });
  // }

  const DeleteFiles = await HelperDeleteFiles(table, find.unique_id);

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
    "canvassing_vendor",
    "pricetag",
    "pricetag_item",
    "purchase_order",
    "purchase_order_item",
  ]);

  if (elasticTables.has(table)) {
    void syncToElastic(table, "delete", hapus);
  }

  return {
    success: true,
    message: hapus,
  };
};
