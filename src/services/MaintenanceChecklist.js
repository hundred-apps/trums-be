import cleanObject from "../libs/CleanObject";
import { GenerateDate } from "../libs/HandleGenerate";
import { HandleVersion } from "../libs/HandleVersion";
import MaintenanceChecklistModel from "../models/MaintenanceChecklistModel";
import ps from "../models/PrismaModel";
import { HandleLog } from "./Log";

const model = MaintenanceChecklistModel;

export class ServiceMaintenanceChecklist {
  name = "";
  value_type = "";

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
      include: { checklist: true, maintenance_options: true },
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
      include: { checklist: true, maintenance_options: true },
    });

    return {
      current_page: parseInt(page),
      total_page: Math.ceil(totalData / limit),
      total_data: totalData,
      query: get,
    };
  }

  async upsert() {
    const generateDate = await GenerateDate();
    const existingData = await this.get();

    var result;

    const upsert = await ps.$transaction(async (tx) => {
      if (!existingData) {
        const create = await tx.maintenance_checklist.create({
          data: { ...this },
        });
        if (!create) throw new Error(`Failed to create`);

        result = create;
      } else {
        const update = await tx.maintenance_checklist.update({
          where: { id: this.id },
          data: { ...this },
        });
        if (!update) throw new Error(`Failed to update`);
        result = update;
      }

      const dataLog = {
        dataLog: this,
        reference: "maintenance_checklist",
        reference_id: result.id,
        action: existingData ? "update" : "add",
        created_by: this.created_by,
        version: 0,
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
