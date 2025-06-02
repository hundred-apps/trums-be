import cleanObject from "../libs/CleanObject";
import { GenerateString } from "../libs/HandleGenerate";
import PricetagVariableModel from "../models/PricetagVariableModel";
import { HandleLog } from "./Log";
import { ServicePricetagCondition } from "./PricetagCondition";

const model = PricetagVariableModel;

export class ServicePricetagVariable {
  unique_id = "";
  name = "";
  type = "";
  slug = "";
  pricetag_condition = [];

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

  async updateSlug() {
    // Ganti spasi dengan "-" dan buat lowercase
    const nameSlug = this.name.toLowerCase().replace(/\s+/g, "-");
    const typeSlug = this.type.toLowerCase().replace(/\s+/g, "-");
    this.slug = `${nameSlug}#${typeSlug}`;
  }

  async get() {
    if (!this.unique_id) return false;
    const existingData = await model.findUnique({
      where: { unique_id: this.unique_id },
      include: { pricetag_condition_operation: true, pricetag_condition_variable: true },
    });
    return !existingData ? false : existingData;
  }

  async getWithName(tx) {
    if (!this.name) throw new Error("Name is required");

    const existingData = await tx.pricetag_variable.findFirst({
      where: { name: this.name },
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
      include: { pricetag_condition_operation: true, pricetag_condition_variable: true },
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
    const { pricetag_condition, ...data } = await this;

    // handle slug
    if (!existingData) {
      // Create new slug for new data
      if (!data.slug)
        data.slug = `${data.name.replace(/\s+/g, "-").toLowerCase()}#${data.type.replace(/\s+/g, "-").toLowerCase()}`;
    } else {
      // Helper function for consistent slug formatting
      const formatSlug = (str) => str.replace(/\s+/g, "-").toLowerCase();

      // Get current values (use existing data for unchanged fields)
      const currentName = data.name ?? existingData.name;
      const currentType = data.type ?? existingData.type;

      // Only update slug if name or type changed
      if (existingData.name !== data.name || existingData.type !== data.type) {
        data.slug = `${formatSlug(currentName)}#${formatSlug(currentType)}`;
      }

      // Check for duplicates
      if (existingData.slug === data.slug) {
        throw new Error(`pricetag variable error: duplicate name and type combination`);
      }
    }

    if (!this.unique_id) {
      const generateId = await GenerateString();
      data.unique_id = generateId;
    }

    const requiredFields = ["name", "type"];
    for (const field of requiredFields) {
      if (!existingData) {
        if (!data[field]) throw new Error(`pricetag variable error : ${field} is required`);
      }
    }

    const result = await tx.pricetag_variable.upsert({
      where: { unique_id: data.unique_id },
      update: { ...data },
      create: { ...data },
    });
    if (!result) throw new Error(`Failed to upsert result`);

    if (pricetag_condition?.length > 0) {
      for (const condition of pricetag_condition) {
        if (this.type === "variable") condition.variable = result.unique_id;
        if (this.type === "operation") condition.operation = result.unique_id;

        const upsertCondition = await new ServicePricetagCondition(condition).upsert(tx);
      }
    }

    const dataLog = {
      dataLog: data,
      reference: "pricetag_variable",
      reference_id: result.unique_id,
      action: existingData ? "update" : "add",
      created_by: data.created_by,
      version: 1,
    };
    const log = await new HandleLog(dataLog);
    const insertLog = await log.create(tx.logs);
    if (!insertLog.success) throw new Error(insertLog.message);

    const find = await tx.pricetag_variable.findUnique({
      where: { unique_id: result.unique_id },
      include: { pricetag_condition_operation: true, pricetag_condition_variable: true },
    });

    return { success: true, message: find };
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
