import { HelperPricetagCondition } from "../helper/HelperPricetag";
import cleanObject from "../libs/CleanObject";
import { GenerateString } from "../libs/HandleGenerate";
import PricetagConditionModel from "../models/PricetagConditionModel";
import { CatalogueExample } from "./Catalogues";
import { ServiceContact } from "./Contact";
import { HandleLog } from "./Log";
import { ServicePricetagVariable } from "./PricetagVariable";

const model = PricetagConditionModel;

export class ServicePricetagCondition {
  unique_id = "";
  tag_id = "";
  variable = {};
  operation = {};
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
      include: { operation_pricetag: true, variable_pricetag: true },
    });

    if (existingData) existingData.contact = null;
    if (existingData) existingData.location = null;

    if (!existingData) return false;

    if (existingData) existingData = await HelperPricetagCondition(existingData);

    if (existingData.variable_pricetag.name === "contact") {
      const findContact = await new ServiceContact({ unique_id: existingData.value }).get();
      existingData.value_data = findContact ? findContact : null;
    } else if (existingData.variable_pricetag.name === "location") {
      const findLocation = await new CatalogueExample({ unique_id: existingData.value }).get();
      existingData.value_data = findLocation ? findLocation : null;
    }

    return existingData;
  }

  async getAll() {
    const { page, limit, filter } = await this;
    const skip = (page - 1) * limit;
    const totalData = await model.count({ where: filter });
    var get = await model.findMany({
      where: filter,
      skip: parseInt(skip),
      take: parseInt(limit),
      include: { operation_pricetag: true, variable_pricetag: true },
    });

    if (get.length > 0) {
      get.forEach(async (e) => {
        e = await HelperPricetagCondition(e);
      });
    }

    return {
      currentPage: parseInt(page),
      total_page: Math.ceil(totalData / limit),
      total_data: totalData,
      query: get,
    };
  }

  async processEntity(type, tx) {
    const name =
      type === "variable"
        ? this.variable.toLowerCase().split(" ").join("_")
        : this.operation.toLowerCase().split(" ").join("_");

    const dataEntity = {
      name,
      type,
    };

    const variable = await new ServicePricetagVariable(dataEntity);

    const findName = await variable.getWithName(tx);

    if (findName) {
      return findName.unique_id;
    }

    const upsert = await variable.upsert(tx);

    return upsert.message.unique_id;
  }

  async upsert(tx) {
    const existingData = await this.get();

    if (!this.unique_id) {
      const generateId = await GenerateString();
      this.unique_id = generateId;
    }

    const requiredFields = ["tag_id", "value"];
    for (const field of requiredFields) {
      if (!existingData) {
        if (!this[field]) throw new Error(`pricetag condition error : ${field} is required`);
      }
    }

    if (this.variable) {
      this.variable = await this.processEntity("variable", tx);
    }

    if (this.operation) {
      this.operation = await this.processEntity("operation", tx);
    }

    const result = await tx.pricetag_condition.upsert({
      where: { unique_id: this.unique_id },
      update: { ...this },
      create: { ...this },
    });
    if (!result) throw new Error(`Failed to upsert result`);

    const dataLog = {
      dataLog: this,
      reference: "pricetag_condition",
      reference_id: result.unique_id,
      action: existingData ? "update" : "add",
      created_by: this.created_by,
      version: 1,
    };
    const log = await new HandleLog(dataLog);
    const insertLog = await log.create(tx.logs);
    if (!insertLog.success) throw new Error(insertLog.message);

    const find = await tx.pricetag_condition.findUnique({
      where: { unique_id: result.unique_id },
      include: { operation_pricetag: true, variable_pricetag: true },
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
