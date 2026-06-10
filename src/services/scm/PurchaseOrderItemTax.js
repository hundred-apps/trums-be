import TableConfig from "../../config/TableConfig";
import { HelperDelete } from "../../helper/HelperDelete";
import cleanObject from "../../libs/CleanObject";
import { GenerateDate, GenerateString } from "../../libs/HandleGenerate";
import { HandleVersion } from "../../libs/HandleVersion";
import { validateEntity } from "../../libs/ValidityEntity";
import ps from "../../models/PrismaModel";
import PurchaseOrderItemTaxModel from "../../models/scm/PurchaseOrderItemTaxModel";
import { HandleLog } from "../Log";

const model = PurchaseOrderItemTaxModel;
const config = TableConfig["purchase_order_item_tax"];

export class ServicesPurchaseOrderItemTaxs {
  unique_id = "";
  purchase_order_item_id = "";
  tax_id = "";
  tax_name = "";
  tax_value = "";
  tax_amount = 0;
  include = false;
  created_by = "";
  is_deleted = false;

  constructor(data) {
    if (data !== null && data !== undefined) {
      const cleanData = cleanObject(data);
      this.#set(cleanData);
    }
  }

  #set(data) {
    Object.keys(this).forEach((key) => {
      if (!(key in data)) {
        delete this[key]; // Hapus properti yang tidak ada di data
      }
    });

    Object.assign(this, data); // Salin properti dari data ke instance
  }

  async get() {
    if (!this.unique_id) {
      return false;
    }

    const existingData = await model.findUnique({
      where: { unique_id: this.unique_id },
      include: config.includes,
    });

    return !existingData ? false : existingData;
  }

  async getAll() {
    const { page, limit, filter } = await this;
    const skip = (page - 1) * limit;

    // Dapatkan total data yang memenuhi filter
    const totalData = await model.count({
      where: filter,
    });

    const get = await model.findMany({
      where: filter,
      skip: parseInt(skip),
      take: parseInt(limit),
      include: config.includes,
    });

    return {
      current_page: parseInt(page),
      total_page: Math.ceil(totalData / limit), // Gunakan total data
      total_data: totalData, // Total data dari query count
      query: get,
    };
  }

  async upsert(tx) {
    const generateDate = await GenerateDate();
    const existingData = await this.get();
    const newVersion = await HandleVersion(existingData);
    this.version = +newVersion;

    if (this.tax_amount) this.tax_amount = +this.tax_amount;
    if (this.include) this.include = JSON.parse(this.include);
    if (data.is_deleted) data.is_deleted = JSON.parse(data.is_deleted);

    if (data.is_deleted && read) {
      const hapusData = { unique_id: read.unique_id, created_by: data.created_by };
      const hapus = await HelperDelete(tx, "purchase_order_item_tax", hapusData, false);

      if (hapus.success) {
        return {
          success: true,
          message: hapus.message,
        };
      } else {
        throw new Error(`error delete item : ${hapus.message}`);
      }
    }

    if (!this.unique_id) {
      const generateId = await GenerateString();
      this.unique_id = generateId;
    }

    if (this.tax_id && !existingData) {
      const findTax = await validateEntity(tx, "taxs", this.tax_id, "tax");
      if (findTax) {
        this.tax_name = this.tax_name ? this.tax_name : findTax.tax_name;
        this.tax_value = +this.tax_value ? +this.tax_value : +findTax.tax_value;
      }
    }

    // upsert
    const result = await tx.purchase_order_item_tax.upsert({
      where: {
        unique_id: this.unique_id,
      },
      update: {
        ...this,
        updated_at: generateDate,
        created_by: undefined,
      },
      create: {
        ...this,
        created_at: generateDate,
        updated_at: generateDate,
      },
    });

    if (!result) {
      throw new Error(`Failed to upsert  ${result}`);
    }

    // insert log
    const dataLog = {
      dataLog: this,
      reference: "purchase_order_item_tax",
      reference_id: result.unique_id,
      action: existingData ? "update" : "add",
      created_by: this.created_by,
      version: +newVersion,
    };

    const log = await new HandleLog(dataLog);

    const insertLog = await log.create(tx.logs);

    if (!insertLog.success) {
      throw new Error(insertLog.message);
    }

    const find = await tx.purchase_order_item_tax.findUnique({
      where: {
        unique_id: this.unique_id,
      },
      include: config.includes,
    });

    return {
      success: true,
      message: find,
    };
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

    if (!find) {
      return {
        success: false,
        message: "data tidak ditemukan",
      };
    }

    const hapus = await model.delete({
      where: {
        unique_id: this.unique_id,
      },
    });

    return {
      success: true,
      message: "berhasil hapus",
    };
  }
}
