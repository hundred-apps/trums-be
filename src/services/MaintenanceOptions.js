import TableConfig from "../config/TableConfig";
import cleanObject from "../libs/CleanObject";
import { GenerateString } from "../libs/HandleGenerate";
import MaintenanceOptionsModel from "../models/MaintenanceOptionsModel";
import ps from "../models/PrismaModel";
import { HandleLog } from "./Log";

const model = MaintenanceOptionsModel;
const config = TableConfig["maintenance_options"];

export class ServiceMaintenanceOptions {
  checklist_id = "";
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
      current_page: parseInt(page),
      total_page: Math.ceil(totalData / limit),
      total_data: totalData,
      query: get,
    };
  }

  async upsert(tx) {
    const existingData = await this.get();
    var result;

    if (!existingData) {
      if (!this.checklist_id) throw new Error("maintenance option error : checklist_id is required");
    }

    if (!this.unique_id) {
      const uid = await GenerateString();
      this.unique_id = uid;
    }

    if (!existingData) {
      const create = await tx.maintenance_options.create({
        data: { ...this },
      });
      if (!create) throw new Error(`Failed to create`);
      result = create;
    } else {
      const update = await tx.maintenance_options.update({
        where: { unique_id: this.unique_id },
        data: { ...this },
      });
      if (!update) throw new Error(`Failed to update`);
      result = update;
    }

    const dataLog = {
      dataLog: this,
      reference: "maintenance_options",
      reference_id: result.unique_id,
      action: existingData ? "update" : "add",
      // created_by: this.created_by,
      version: 1,
    };
    const log = await new HandleLog(dataLog);
    const insertLog = await log.create(tx.logs);
    if (!insertLog.success) throw new Error(insertLog.message);

    return { success: true, message: result };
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
