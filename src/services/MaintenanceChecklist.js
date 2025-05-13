import cleanObject from "../libs/CleanObject";
import { GenerateString } from "../libs/HandleGenerate";
import MaintenanceChecklistModel from "../models/MaintenanceChecklistModel";
import ps from "../models/PrismaModel";
import { HandleLog } from "./Log";
import { ServiceMaintenanceOptions } from "./MaintenanceOptions";

const model = MaintenanceChecklistModel;

export class ServiceMaintenanceChecklist {
  unique_id = "";
  name = "";
  value_type = "";
  maintenance_options = [];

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
    const existingData = await this.get();
    const { maintenance_option, ...data } = await this;

    var result;

    if (!data.unique_id) {
      const uid = await GenerateString();
      data.unique_id = uid;
    }

    const upsert = await ps.$transaction(async (tx) => {
      if (!existingData) {
        const create = await tx.maintenance_checklist.create({
          data: { ...data },
        });
        if (!create) throw new Error(`Failed to create`);

        result = create;
      } else {
        const update = await tx.maintenance_checklist.update({
          where: { unique_id: data.unique_id },
          data: { ...data },
        });
        if (!update) throw new Error(`Failed to update`);
        result = update;
      }

      if (maintenance_option.length >= 1) {
        for (const dataOption of maintenance_option) {
          dataOption.checklist_id = result.unique_id;
          const upsert = await new ServiceMaintenanceOptions(dataOption).upsert(tx);
          if (!upsert.success) throw new Error(upsert.message);
        }
      }

      const dataLog = {
        dataLog: data,
        reference: "maintenance_checklist",
        reference_id: result.unique_id,
        action: existingData ? "update" : "add",
        // created_by: this.created_by,
        version: 0,
      };
      const log = await new HandleLog(dataLog);
      const insertLog = await log.create(tx.logs);
      if (!insertLog.success) throw new Error(insertLog.message);

      return await tx.maintenance_checklist.findUnique({
        where: { unique_id: result.unique_id },
        include: { checklist: true, maintenance_options: true },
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
