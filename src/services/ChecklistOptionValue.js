import cleanObject from "../libs/CleanObject";
import { GenerateString } from "../libs/HandleGenerate";
import ChecklistOptionValueModel from "../models/ChecklistOptionValueModel";
import { HandleLog } from "./Log";

const model = ChecklistOptionValueModel;

export class ServiceChecklistOptionValue {
  checklist_id = 0;
  value = "";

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
      include: { checklist: true },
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
      include: { checklist: true },
    });
    return {
      current_page: parseInt(page),
      total_page: Math.ceil(totalData / limit),
      total_data: totalData,
      query: get,
    };
  }

  async upsert(tx) {
    const { created_by, ...dataChecklistOption } = this;

    const existingData = await this.get();
    var result;

    if (!existingData) {
      if (!this.checklist_id) throw new Error(`checklist option error : checklist_id is required`);
    }

    if (!dataChecklistOption.unique_id) {
      const uid = await GenerateString();
      dataChecklistOption.unique_id = uid;
    }

    // const upsert = await ps.$transaction(async (tx) => {
    const upsert = await tx.checklist_option_value.upsert({
      where: { unique_id: dataChecklistOption.unique_id },
      update: { ...dataChecklistOption },
      create: { ...dataChecklistOption },
    });
    if (!upsert) throw new Error(`Failed to upsert checklist option`);
    result = upsert;

    const dataLog = {
      dataLog: dataChecklistOption,
      reference: "checklist_option_value",
      reference_id: result.unique_id,
      action: existingData ? "update" : "add",
      // created_by: this.created_by,
      version: 0,
    };
    const log = await new HandleLog(dataLog);
    const insertLog = await log.create(tx.logs);
    if (!insertLog.success) throw new Error(insertLog.message);
    // return result;
    // });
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
