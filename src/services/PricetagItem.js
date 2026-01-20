import TableConfig from "../config/TableConfig";
import { HelperCatalogue } from "../helper/HelperCatalogues";
import { HelperGetFiles, HelperInsertFiles } from "../helper/HelperFiles";
import { HelperRelationGetTrails } from "../helper/HelperItemRequestTrail";
import { HelperPricetagCondition } from "../helper/HelperPricetag";
import cleanObject from "../libs/CleanObject";
import { DeleteFiles } from "../libs/DeleteFiles";
import { GenerateDate, GenerateString } from "../libs/HandleGenerate";
import { validateEntity } from "../libs/ValidityEntity";
import PriceTagItemModel from "../models/PriceTagItemModel";
import { HandleLog } from "./Log";
import { ServicesUnits } from "./Units";

const model = PriceTagItemModel;
const config = TableConfig["pricetag_item"];

export class ServicePricetagItem {
  unique_id = "";
  tag_id = "";
  catalogue_id = "";
  catalogue_name = "";
  catalogue_version = 0;
  inventory_id = "";
  inventory_version = 0;
  unit_id = "";
  unit_name = "";
  unit_version = 0;
  reference = "";
  reference_id = "";
  price = 0;
  quantity = 0;
  files = [];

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

    if (existingData) {
      if (existingData.pricetag.pricetag_condition) {
        existingData.pricetag.pricetag_condition = await HelperPricetagCondition(
          existingData.pricetag.pricetag_condition,
        );
      }

      if (existingData.pricetag) {
        const findFiles = await HelperGetFiles("pricetag", existingData.pricetag.unique_id);
        existingData.pricetag.files = findFiles;
      }

      const findFiles = await HelperGetFiles("pricetag_item", existingData.unique_id);
      existingData.files = findFiles;

      await HelperRelationGetTrails(existingData);

      return existingData;
    } else {
      return false;
    }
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

    if (get.length > 0) {
      for (const e of get) {
        const findFiles = await HelperGetFiles("pricetag_item", e.unique_id);
        e.files = findFiles;

        if (e.pricetag.pricetag_condition)
          e.pricetag.pricetag_condition = await HelperPricetagCondition(e.pricetag.pricetag_condition);

        if (e.pricetag) {
          const findFiles = await HelperGetFiles("pricetag", e.pricetag.unique_id);
          e.pricetag.files = findFiles;
        }
      }
    }

    return {
      currentPage: parseInt(page),
      total_page: Math.ceil(totalData / limit),
      total_data: totalData,
      query: get,
    };
  }

  async upsert(tx) {
    let savedFiles = [];
    const generateDate = await GenerateDate();
    const { files, ...data } = this;
    const existingData = await this.get();
    savedFiles = files;

    try {
      if (!data.unique_id) {
        const generateId = await GenerateString();
        data.unique_id = generateId;
      }

      if (data.catalogue_version) data.catalogue_version = +data.catalogue_version;
      if (data.inventory_version) data.inventory_version = +data.inventory_version;
      if (data.unit_version) data.unit_version = +data.unit_version;
      if (data.price) data.price = +data.price;
      if (data.quantity) data.quantity = +data.quantity;

      const requiredFields = ["tag_id", "price"];
      for (const field of requiredFields) {
        if (!existingData) {
          if (data[field] === undefined || data[field] === null || data[field] === "") {
            throw new Error(`pricetag item error : ${field} is required`);
          }
        }
      }

      //find relation
      // await data.findRelation();
      if (data.tag_id) {
        const findTag = await validateEntity(tx, "pricetag", data.tag_id, "pricetag");
      }

      // catalogue
      let UpsertCatalogue = await HelperCatalogue(tx, data);
      delete data.catalogue_name;

      if (data.inventory_id) {
        const findInvetories = await validateEntity(tx, "inventories", data.inventory_id, "inventory");
        data.inventory_version = +data.inventory_version ? +data.inventory_version : +findInvetories.version;
      }

      const units = await this.handleUnit(tx);
      if (units) {
        data.unit_id = units.unique_id;
        data.unit_name = data.unit_name ? data.unit_name : units.name;
        data.unit_version = +data.unit_version ? +data.unit_version : +units.version;
      }

      console.log(data);

      const result = await tx.pricetag_item.upsert({
        where: { unique_id: data.unique_id },
        update: { ...data, updated_at: generateDate },
        create: { ...data, created_at: generateDate, updated_at: generateDate },
      });
      if (!result) throw new Error(`Failed to upsert result`);

      // handle file
      await HelperInsertFiles(tx, files, result, "pricetag_item");

      const dataLog = {
        dataLog: data,
        reference: "pricetag_item",
        reference_id: result.unique_id,
        action: existingData ? "update" : "add",
        created_by: data.created_by,
        version: 1,
      };
      const log = await new HandleLog(dataLog);
      const insertLog = await log.create(tx.logs);
      if (!insertLog.success) throw new Error(insertLog.message);

      return { success: true, message: result };
    } catch (error) {
      if (savedFiles && savedFiles?.length >= 1) {
        for (const filePath of savedFiles) {
          await DeleteFiles(filePath.filename);
        }
      }

      throw new Error(`pricetag_item error : Failed to upsert  ${error}`);
    }
  }

  async handleUnit(tx) {
    const data = {};
    if (this.unit_id) {
      data.unique_id = this.unit_id;
    }

    if (this.unit_name) {
      data.name = this.unit_name;
      const upsertUnit = await new ServicesUnits(data).upsert(tx);
      return upsertUnit.message;
    } else if (this.unit_id && !this.unit_name) {
      const findUnit = await validateEntity(tx, "units", this.unit_id, "unit");
      return findUnit;
    }

    return false;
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
