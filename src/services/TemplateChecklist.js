import TableConfig from "../config/TableConfig";
import cleanObject from "../libs/CleanObject";
import { GenerateDate, GenerateString } from "../libs/HandleGenerate";
import { HandleVersion } from "../libs/HandleVersion";
import { withTransaction } from "../models/PrismaModel";
import TemplateChecklistModel from "../models/TemplateChecklistModel";
import { HandleLog } from "./Log";
import { ServiceTemplateChecklistInventory } from "./TemplateChecklistInventory";
import { ServiceTemplateChecklistItem } from "./TemplateChecklistItem";

const model = TemplateChecklistModel;
const config = TableConfig["template_checklist"];

export class ServiceTemplateChecklist {
  unique_id = "";
  name = "";
  is_hour_meter = "";
  is_kilo_meter = "";
  hour_meter = "";
  kilo_meter = "";
  created_by = "";
  template_checklist_item = [];
  template_checklist_inventory = [];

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
    const newVersion = await HandleVersion(existingData);
    const { template_checklist_item, template_checklist_inventory, ...data } = await this;
    data.version = +newVersion;

    if (!data.unique_id) {
      const generateId = await GenerateString();
      data.unique_id = generateId;
    }

    // handle true atau false
    if (data.is_hour_meter) {
      if (data.is_hour_meter === "true" || data.is_hour_meter === true) {
        data.is_hour_meter = true;
      } else if (data.is_hour_meter === "false" || data.is_hour_meter === false) {
        data.is_hour_meter = false;
      } else {
        throw new Error("Invalid value for is_hour_meter. Must be true or false.");
      }
    }

    if (data.is_kilo_meter) {
      if (data.is_kilo_meter === "true" || data.is_kilo_meter === true) {
        data.is_kilo_meter = true;
      } else if (data.is_kilo_meter === "false" || data.is_kilo_meter === false) {
        data.is_kilo_meter = false;
      } else {
        throw new Error("Invalid value for is_kilo_meter. Must be true or false.");
      }
    }

    const upsert = await withTransaction(transaction, async (tx) => {
      const result = await tx.template_checklist.upsert({
        where: { unique_id: data.unique_id },
        update: { ...data, updated_at: generateDate, created_by: undefined },
        create: { ...data, created_at: generateDate, updated_at: generateDate },
      });
      if (!result) throw new Error(`Failed to upsert result`);

      // handle template item
      if (template_checklist_item?.length > 0) {
        for (const item of template_checklist_item) {
          item.template_checklist_id = result.unique_id;
          const checklistItem = await new ServiceTemplateChecklistItem(item).upsert(tx);
        }
      }

      // handle template inventory
      if (template_checklist_inventory?.length > 0) {
        for (const inventory of template_checklist_inventory) {
          inventory.template_checklist_id = result.unique_id;
          const inventoryResult = await new ServiceTemplateChecklistInventory(inventory).upsert(tx);
        }
      }

      const dataLog = {
        dataLog: data,
        reference: "template_checklist",
        reference_id: result.unique_id,
        action: existingData ? "update" : "add",
        created_by: data.created_by,
        version: +newVersion,
      };
      const log = await new HandleLog(dataLog);
      const insertLog = await log.create(tx.logs);
      if (!insertLog.success) throw new Error(insertLog.message);

      return tx.template_checklist.findUnique({
        where: { unique_id: result.unique_id },
        include: { template_checklist_item: true, template_checklist_inventory: true },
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
