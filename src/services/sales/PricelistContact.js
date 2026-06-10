import TableConfig from "../../config/TableConfig";
import cleanObject from "../../libs/CleanObject";
import { GenerateDate, GenerateString } from "../../libs/HandleGenerate";
import { HandleVersion } from "../../libs/HandleVersion";
import PricelistContactModel from "../../models/sales/PricelistContactModel";
import { ServiceContact } from "../Contact";
import { HandleLog } from "../Log";

const model = PricelistContactModel;
const config = TableConfig["pricelist_contact"];

export class ServicesPricelistContact {
  unique_id = "";
  pricelist_id = "";
  contact_id = "";
  contact_name = "";
  contact_version = 0;
  created_by = "";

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
    const generateDate = await GenerateDate();
    const existingData = await this.get();
    const newVersion = await HandleVersion(existingData);
    this.version = +newVersion;

    if (!existingData) {
      if (!this.pricelist_id) throw new Error(`pricelist contact error : pricelist_id harus di isi`);
      if (!this.contact_id) throw new Error(`pricelist contact error : contact_id harus di isi`);
    }

    if (this.contact_id) {
      const contact = await new ServiceContact({ unique_id: this.contact_id }).get();
      if (!contact) throw new Error(`pricelist contact error : contact tidak ditemukan`);

      if (!this.contact_name) this.contact_name = await contact.name;
      if (!this.contact_version) this.contact_version = await contact.version;
    }

    if (!this.unique_id) {
      const generateId = await GenerateString();
      this.unique_id = generateId;
    }

    const result = await tx.pricelist_contact.upsert({
      where: { unique_id: this.unique_id },
      update: { ...this, updated_at: generateDate, created_by: undefined },
      create: { ...this, created_at: generateDate, updated_at: generateDate },
    });
    if (!result) throw new Error(`Failed to upsert result`);

    const dataLog = {
      dataLog: this,
      reference: "pricelist_contact",
      reference_id: result.unique_id,
      action: existingData ? "update" : "add",
      created_by: this.created_by,
      version: +newVersion,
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
