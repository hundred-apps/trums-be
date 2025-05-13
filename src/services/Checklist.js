import cleanObject from "../libs/CleanObject";
import { GenerateString } from "../libs/HandleGenerate";
import ChecklistModel from "../models/ChecklistModel";
import ps from "../models/PrismaModel";
import { ServiceChecklistOptionValue } from "./ChecklistOptionValue";
import { HandleLog } from "./Log";

const model = ChecklistModel;

export class ServiceChecklist {
  unique_id = "";
  checklist_id = 0;
  name = "";
  reference = "";
  reference_id = "";
  checklist_option = [];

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
      include: { checklist_option_value: true, maintenance_checklist: true },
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
      include: { checklist_option_value: true, maintenance_checklist: true },
    });
    return {
      current_page: parseInt(page),
      total_page: Math.ceil(totalData / limit),
      total_data: totalData,
      query: get,
    };
  }

  async upsert() {
    const { checklist_option, ...dataChecklist } = this;
    const existingData = await this.get();
    var result;

    if (!dataChecklist.unique_id) {
      const uid = await GenerateString();
      dataChecklist.unique_id = uid;
    }

    if (this.reference) {
      if (!this.reference_id) throw new Error(`checklist error : reference_id is required`);
    }

    const upsert = await ps.$transaction(async (tx) => {
      const update = await tx.checklist.upsert({
        where: { unique_id: dataChecklist.unique_id },
        update: { ...dataChecklist },
        create: { ...dataChecklist },
      });
      if (!update) throw new Error(`Failed to update`);
      result = update;

      if (checklist_option.length >= 1) {
        for (const dataOption of checklist_option) {
          dataOption.checklist_id = result.unique_id;

          const upSertChecklistOption = await new ServiceChecklistOptionValue(dataOption).upsert(tx);
          if (!upSertChecklistOption.success)
            throw new Error(`Failed to upsert checklist option ${upSertChecklistOption.message}`);
        }
      }

      const dataLog = {
        dataLog: dataChecklist,
        reference: "checklist",
        reference_id: result.unique_id,
        action: existingData ? "update" : "add",
        // created_by: created_by,
        version: 0,
      };
      const log = await new HandleLog(dataLog);
      const insertLog = await log.create(tx.logs);
      if (!insertLog.success) throw new Error(`log eror ${insertLog.message}`);
      return await tx.checklist.findUnique({
        where: { unique_id: dataChecklist.unique_id },
        include: { checklist_option_value: true, maintenance_checklist: true },
      });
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
