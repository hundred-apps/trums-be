import TableConfig from "../config/TableConfig";
import cleanObject from "../libs/CleanObject";
import { GenerateDate, generatePricetagCode, GenerateString, GenerateUniqueCode } from "../libs/HandleGenerate";
import { withTransaction } from "../models/PrismaModel";
import TransactionRecaps from "../models/TransactionRecapsModel";
import { HandleLog } from "./Log";
import { ServiceTransactionRecapsItems } from "./TransactionRecapsItem";

const model = TransactionRecaps;
const config = TableConfig["transaction_recaps"];

export class ServiceTransactionRecaps {
  unique_id = "";
  unique_code = "";
  contact_id = "";
  contact_name = "";
  contact_version = "";
  created_by = "";
  recaps_item = [];

  constructor(data) {
    if (data !== null && data !== undefined) {
      const cleanData = cleanObject(data);
      this.#set(cleanData);
    }
  }

  #set(data) {
    Object.keys(this).forEach((key) => {
      if (!(key in data)) {
        delete this[key];
      }
    });
    Object.assign(this, data);
  }

  async get() {
    if (!this.unique_id) return false;
    const existingData = await model.findUnique({
      where: { unique_id: this.unique_id },
      include: config.includes,
    });
    return !existingData ? false : existingData;
  }

  async getAll() {
    const { page, limit, filter } = await this;
    const skip = (page - 1) * limit;
    const totalData = await model.count({ where: filter });
    const get = await model.findMany({
      where: filter,
      skip: parseInt(skip),
      take: parseInt(limit),
      include: config.includes,
    });
    return {
      currentPage: parseInt(page),
      total_page: Math.ceil(totalData / limit),
      total_data: totalData,
      query: get,
    };
  }

  async upsert(transaction) {
    const generateDate = await GenerateDate();
    const existingData = await this.get();
    const { recaps_item, ...dataRecaps } = this;

    if (!this.unique_id) {
      const generateId = await GenerateString();
      dataRecaps.unique_id = generateId;
    }

    const upsert = await withTransaction(transaction, async (tx) => {
      if (!dataRecaps.unique_code && !existingData.unique_code) {
        const Ucode = await generatePricetagCode(tx.transaction_recaps, `TRC/TMP`.toUpperCase());
        dataRecaps.unique_code = Ucode;
      }

      const result = await tx.transaction_recaps.upsert({
        where: { unique_id: dataRecaps.unique_id },
        update: { ...dataRecaps, updated_at: generateDate, created_by: undefined },
        create: { ...dataRecaps, created_at: generateDate, updated_at: generateDate },
      });
      if (!result) throw new Error(`Failed to upsert result`);

      if (recaps_item.length >= 1) {
        for (const dataItems of recaps_item) {
          dataItems.recap_id = result.unique_id;
          const TransRecapsItem = await new ServiceTransactionRecapsItems(dataItems);
          await TransRecapsItem.upsert(tx);
        }
      }

      const dataLog = {
        dataLog: dataRecaps,
        reference: "transaction_recaps",
        reference_id: result.unique_id,
        action: existingData ? "update" : "add",
        created_by: dataRecaps.created_by,
        version: 1,
      };
      const log = await new HandleLog(dataLog);
      const insertLog = await log.create(tx.logs);
      if (!insertLog.success) throw new Error(insertLog.message);
      return result;
    });
    return { success: true, message: upsert };
  }

  async save() {
    const result = await model.update({
      where: { unique_id: this.unique_id },
      data: { ...this },
    });
    this.#set(result);
  }

  async delete() {
    const find = await this.get();
    if (!find) return { success: false, message: "data tidak ditemukan" };
    const hapus = await model.delete({ where: { unique_id: this.unique_id } });
    return { success: true, message: "berhasil hapus" };
  }
}
