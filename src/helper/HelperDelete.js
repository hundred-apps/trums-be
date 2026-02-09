import { HandleLog } from "../services/Log";
import { HelperDeleteFiles } from "./HelperFiles";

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

  return {
    success: true,
    message: hapus,
  };
};
