import TableConfig from "../config/TableConfig";
import { GenerateDate } from "../libs/HandleGenerate";
import { HandleVersion } from "../libs/HandleVersion";
import { HandleLog } from "../services/Log";

export const HandleUpsert = async (tx, table, data = {}) => {
  const config = TableConfig[table];
  const generateDate = await GenerateDate();

  const existingData = await tx[table].findUnique({
    where: {
      unique_id: data.unique_id,
    },
  });

  const newVersion = await HandleVersion(existingData);
  data.version = +newVersion;

  const result = await tx[table].upsert({
    where: {
      unique_id: data.unique_id,
    },
    update: {
      ...data,
      updated_at: generateDate,
    },
    create: {
      ...data,
      created_at: generateDate,
      updated_at: generateDate,
    },
    include: config.includes,
  });

  // insert log
  const dataLog = {
    dataLog: data,
    reference: table,
    reference_id: data.unique_id,
    action: existingData ? "update" : "add",
    created_by: data.created_by,
    version: +newVersion,
  };

  const log = await new HandleLog(dataLog);

  const insertLog = await log.create(tx.logs);

  if (!insertLog.success) {
    throw new Error(insertLog.message);
  }
};
