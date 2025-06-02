import TableConfig from "../config/TableConfig";
import cleanObject from "../libs/CleanObject";
import { GenerateString } from "../libs/HandleGenerate";
import PriceTagItemModel from "../models/PriceTagItemModel";
import { CatalogueExample } from "./Catalogues";
import { ServicesInventories } from "./inventory_management/Inventories";
import { HandleLog } from "./Log";
import { ServicePriceTag } from "./Pricetag";

const model = PriceTagItemModel;
const config = TableConfig["pricetag_item"];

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

  async findRelation() {
    if (this.tag_id) {
      const findTag = await new ServicePriceTag({ unique_id: this.tag_id }).get();
      if (!findTag) throw new Error(`pricetag item error : tag not found`);
    }

    if (this.catalogue_id) {
      const findCatalogue = await new CatalogueExample({ unique_id: this.catalogue_id }).get();
      if (!findCatalogue) throw new Error(`pricetag item error : item not found`);
    }

    if (this.inventory_id) {
      const findInvetories = await new ServicesInventories({ unique_id: this.inventory_id }).get();
      if (!findInvetories) throw new Error(`pricetag item error : inventory not found`);
    }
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
        if (this[field] === undefined || this[field] === null || this[field] === "") {
          throw new Error(`pricetag item error : ${field} is required`);
        }
      }
    }

    //find relation
    // await this.findRelation();
    if (this.tag_id) {
      const findTag = await tx.pricetag.findUnique({ where: { unique_id: this.tag_id } });
      if (!findTag) throw new Error(`pricetag item error : price tag not found`);
    }

    if (this.catalogue_id) {
      const findCatalogue = await tx.catalogues.findUnique({ where: { unique_id: this.catalogue_id } });
      if (!findCatalogue) throw new Error(`pricetag item error : item not found`);
    }

    if (this.inventory_id) {
      const findInvetories = await tx.inventories.findUnique({ where: { unique_id: this.inventory_id } });
      if (!findInvetories) throw new Error(`pricetag item error : inventory not found`);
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
