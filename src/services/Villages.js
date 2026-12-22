import cleanObject from "../libs/CleanObject";
import { GenerateDate, GenerateString } from "../libs/HandleGenerate";
import { HandleVersion } from "../libs/HandleVersion";
import { withTransaction } from "../models/PrismaModel";
import VillageModel from "../models/VillageModel";
import { HandleLog } from "./Log";

const model = VillageModel;

export class ServiceVillages {
  unique_id = "";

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
    if (!this.id) return false;
    const existingData = await model.findUnique({
      where: { id: this.id },
      include: { tax_item: true },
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
      include: { tax_item: true },
    });
    return {
      current_page: parseInt(page),
      total_page: Math.ceil(totalData / limit),
      total_data: totalData,
      query: get,
    };
  }

  async upsert(transaction) {
    const generateDate = await GenerateDate();
    const existingData = await this.get();

    const upsert = await withTransaction(transaction, async (tx) => {
      const result = await tx.villages.upsert({
        where: { id: this.id },
        update: { ...this },
        create: { ...this },
      });
      if (!result) throw new Error(`Failed to upsert result`);
      const dataLog = {
        dataLog: this,
        reference: "villages",
        reference_id: result.unique_id,
        action: existingData ? "update" : "add",
        created_by: this.created_by,
        version: +newVersion,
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
      where: { id: this.id },
      data: { ...this },
    });
    this.#set(result);
  }

  async delete() {
    const find = await this.get();
    if (!find) return { success: false, message: "data tidak ditemukan" };
    const hapus = await model.delete({ where: { id: this.id } });
    return { success: true, message: "berhasil hapus" };
  }
}
