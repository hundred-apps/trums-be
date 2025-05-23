import cleanObject from "../libs/CleanObject";
import { GenerateString } from "../libs/HandleGenerate";
import PriceTagItemModel from "../models/PriceTagItemModel";
import { HandleLog } from "./Log";

const model = PriceTagItemModel;

export class ServicePricetagItem {
  unique_id = "";
  tag_id = "";
  catalogue_id = "";
  inventory_id = "";
  price = 0;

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
      include: {
        catalogue: true,
        inventory: true,
        pricetag: {
          include: { pricetag_condition: { include: { operation_pricetag: true, variable_pricetag: true } } },
        },
      },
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
      include: {
        catalogue: true,
        inventory: true,
        pricetag: {
          include: { pricetag_condition: { include: { operation_pricetag: true, variable_pricetag: true } } },
        },
      },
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

    const requiredFields = ["tag_id", "catalogue_id", "price"];
    for (const field of requiredFields) {
      if (!existingData) {
        if (!this[field]) throw new Error(`pricetag item error : ${field} is required`);
      } else {
        if (!this[field]) this[field] = existingData[field];
      }
    }

    const result = await tx.pricetag_item.upsert({
      where: { unique_id: this.unique_id },
      update: { ...this },
      create: { ...this },
    });
    if (!result) throw new Error(`Failed to upsert result`);

    const dataLog = {
      dataLog: this,
      reference: "pricetag_item",
      reference_id: result.unique_id,
      action: existingData ? "update" : "add",
      created_by: this.created_by,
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
