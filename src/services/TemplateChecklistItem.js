import TableConfig from "../config/TableConfig";
import cleanObject from "../libs/CleanObject";
import { GenerateString } from "../libs/HandleGenerate";
import TemplateChecklistItemModel from "../models/TemplateChecklistItemModel";
import { HandleLog } from "./Log";
import { ServiceMaintenanceChecklist } from "./MaintenanceChecklist";

const model = TemplateChecklistItemModel;
const config = TableConfig["template_checklist_item"];

export class ServiceTemplateChecklistItem {
  unique_id = "";
  template_checklist_id = "";
  checklist_id = "";
  checklist_version = "";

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

  async upsert(tx) {
    const existingData = await this.get();

    if (!this.unique_id) {
      const generateId = await GenerateString();
      this.unique_id = generateId;
    }

    // handle maintencance version
    if (this.checklist_id) {
      const checklist = await new ServiceMaintenanceChecklist({ unique_id: this.checklist_id }).get();
      if (!checklist) throw new Error("checklist item error :  Checklist not found");

      this.checklist_version = this.checklist_version ? +this.checklist_version : checklist.version;
    }

    const result = await tx.template_checklist_item.upsert({
      where: { unique_id: this.unique_id },
      update: { ...this },
      create: { ...this },
    });

    if (!result) throw new Error(`Failed to upsert result`);
    const dataLog = {
      dataLog: this,
      reference: "template_checklist_item",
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
