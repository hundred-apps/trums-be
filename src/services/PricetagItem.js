import TableConfig from "../config/TableConfig";
import { HelperCatalogue } from "../helper/HelperCatalogues";
import { HelperDelete } from "../helper/HelperDelete";
import { HelperGetFiles, HelperInsertFiles } from "../helper/HelperFiles";
import { HelperRelationGetTrails } from "../helper/HelperItemRequestTrail";
import { HelperPricetagCondition } from "../helper/HelperPricetag";
import { getReferencePricetagItem } from "../helper/HelperPricetagItem";
import { HelperGetTransactionRef, HelperRefrenceTransaction } from "../helper/HelperRefrenceTransaction";
import { HelperUnit } from "../helper/HelperUnits";
// import { syncToElastic } from "../helper/SycnElasticSearch";
import cleanObject from "../libs/CleanObject";
import { DeleteFiles } from "../libs/DeleteFiles";
import { GenerateDate, GenerateString } from "../libs/HandleGenerate";
import { HandleVersion } from "../libs/HandleVersion";
import { validateEntity } from "../libs/ValidityEntity";
import PriceTagItemModel from "../models/PriceTagItemModel";
import CanvassingVendorModel from "../models/scm/CanvassingVendorModel";
import { HandleLog } from "./Log";
import { ServicesUnits } from "./Units";

const model = PriceTagItemModel;
const config = TableConfig["pricetag_item"];

export class ServicePricetagItem {
  unique_id = "";
  tag_id = "";
  name = "";
  type = "";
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
  note = "";
  status_item = "";
  delivery = "";
  files = [];
  type_file = "";
  is_deleted = false;
  created_by = "";
  reference_transaction = [];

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

      await getReferencePricetagItem(existingData);

      await HelperGetTransactionRef("pricetag_item", existingData);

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

        await getReferencePricetagItem(e);

        await HelperGetTransactionRef("pricetag_item", e);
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
    const { files, type_file, reference_transaction, ...data } = this;
    const existingData = await this.get();
    const newVersion = await HandleVersion(existingData);

    savedFiles = files;
    data.version = +newVersion;

    try {
      if (data.is_deleted) data.is_deleted = JSON.parse(data.is_deleted);

      if (data.is_deleted && existingData) {
        const hapusData = { unique_id: existingData.unique_id, created_by: data.created_by };
        const hapus = await HelperDelete(tx, "pricetag_item", hapusData, true);

        if (hapus.success) {
          return {
            success: true,
            message: hapus.message,
          };
        } else {
          throw new Error(`error delete item : ${hapus.message}`);
        }
      }

      if (!data.unique_id) {
        const generateId = await GenerateString();
        data.unique_id = generateId;
      }

      if (data.catalogue_version) data.catalogue_version = +data.catalogue_version;
      if (data.inventory_version) data.inventory_version = +data.inventory_version;
      if (data.unit_version) data.unit_version = +data.unit_version;
      if (data.price) data.price = +data.price;
      if (data.quantity) data.quantity = +data.quantity;
      if (data.type) data.type = JSON.parse(data.type);

      const requiredFields = ["tag_id", "price"];
      for (const field of requiredFields) {
        if (!existingData) {
          if (data[field] === undefined || data[field] === null || data[field] === "") {
            throw new Error(`pricetag item error : ${field} is required`);
          }
        }
      }

      if (!existingData) {
        if (data.tag_id) {
          const findTag = await validateEntity(tx, "pricetag", data.tag_id, "pricetag");
        }

        if (data.inventory_id) {
          const findInvetories = await validateEntity(tx, "inventories", data.inventory_id, "inventory");
          data.inventory_version = +data.inventory_version ? +data.inventory_version : +findInvetories.version;
        }
      }

      // catalogue
      let UpsertCatalogue = await HelperCatalogue(tx, data);
      delete data.catalogue_name;

      const units = await HelperUnit(tx, data);

      const result = await tx.pricetag_item.upsert({
        where: { unique_id: data.unique_id },
        update: { ...data, updated_at: generateDate, created_by: undefined },
        create: { ...data, created_at: generateDate, updated_at: generateDate },
        include: config.includes,
      });

      if (!result) throw new Error(`Failed to upsert result`);

      // handle reference_transaction
      await HelperRefrenceTransaction(tx, reference_transaction, data, "pricetag_item");

      // console.log("lohh ", files, type_file);

      // handle file
      await HelperInsertFiles(tx, files, result, "pricetag_item", type_file);

      const dataLog = {
        dataLog: data,
        reference: "pricetag_item",
        reference_id: result.unique_id,
        action: existingData ? "update" : "add",
        created_by: data.created_by,
        version: +newVersion,
      };

      const log = await new HandleLog(dataLog);
      const insertLog = await log.create(tx.logs);
      if (!insertLog.success) throw new Error(insertLog.message);

      // sync to elastic
      // const sync = await syncToElastic({
      //   tx: tx,
      //   index: "pricetag_item",
      //   action: existingData ? "update" : "create",
      //   id: result.unique_id,
      //   data: result,
      // });

      // if (!sync.success) {
      //   throw new Error("sync error ", sync.data);
      // }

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

  async save() {
    const result = await model.update({
      where: { unique_id: this.unique_id },
      data: { ...this },
    });
    this.#set(result);
  }

  async delete(tx) {
    const modelItem = tx ? tx.pricetag_item : model;

    const find = await this.get();
    if (!find) return { success: false, message: "data tidak ditemukan" };
    const hapus = await modelItem.delete({ where: { unique_id: this.unique_id } });
    return { success: true, message: "berhasil hapus" };
  }
}
