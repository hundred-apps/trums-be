import TableConfig from "../config/TableConfig";
import cleanObject from "../libs/CleanObject";
import { GenerateString } from "../libs/HandleGenerate";
import TemplateChecklistInventoryModel from "../models/TemplateChecklistInventoryModel";
import { ServicesInventories } from "./inventory_management/Inventories";
import { HandleLog } from "./Log";
import { ServiceMaintenanceChecklist } from "./MaintenanceChecklist";
import { ServiceTemplateChecklist } from "./TemplateChecklist";

const model = TemplateChecklistInventoryModel;
const config = TableConfig["template_checklist_item"];

export class ServiceTemplateChecklistInventory {
  unique_id = "";
  template_checklist_id = "";
  inventory_id = "";
  inventory_version = 0;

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
      //   include: config.includes,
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
      //   include: config.includes,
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
    if (this.template_checklist_id) {
      const checklist = await tx.template_checklist.findUnique({ where: { unique_id: this.template_checklist_id } });
      if (!checklist) throw new Error("checklist inventory error :  template checklist not found");
    }

    // handle inventory version
    if (this.inventory_id) {
      const inventory = await tx.inventories.findUnique({ where: { unique_id: this.inventory_id } });
      if (!inventory) throw new Error("checklist inventory error :  inventory not found");

      this.inventory_version = this.inventory_version ? +this.inventory_version : inventory.version;
    }

    const result = await tx.template_checklist_inventory.upsert({
      where: { unique_id: this.unique_id },
      update: { ...this },
      create: { ...this },
    });

    if (!result) throw new Error(`Failed to upsert result`);
    const dataLog = {
      dataLog: this,
      reference: "template_checklist_inventory",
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
