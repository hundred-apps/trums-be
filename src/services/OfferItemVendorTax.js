import { GenerateDate, GenerateString } from "../libs/HandleGenerate";
import { HandleLog } from "./Log";
import { HandleVersion } from "../libs/HandleVersion";
import cleanObject from "../libs/CleanObject";
import OfferItemVendorTaxModel from "../models/OfferItemvendorTax";
import { validateEntity } from "../libs/ValidityEntity";
import TableConfig from "../config/TableConfig";

const model = OfferItemVendorTaxModel;
const config = TableConfig["offers_item_vendor_tax"];

export class ServiceOfferItemVendorTax {
  unique_id = "";
  offers_item_vendor_id = "";
  tax_item_id = "";
  tax_value = 0;
  tax_amount = 0;
  include = true;
  version = 0;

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

    return existingData;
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

    if (!existingData) {
      if (!this.tax_item_id) throw new Error(`offer item vendor error tax : tax_item_id harus di isi`);
      if (!this.offers_item_vendor_id)
        throw new Error(`offer item vendor error tax : offers_item_vendor_id harus di isi`);
    }

    if (this.tax_value) this.tax_value = +this.tax_value;
    if (this.tax_amount) this.tax_amount = +this.tax_amount;
    if (this.include) this.include = JSON.parse(this.include);

    if (!this.unique_id) {
      const generateId = await GenerateString();
      this.unique_id = generateId;
    }

    if (!existingData) {
      // handle tax
      if (this.tax_item_id) {
        const findTax = await validateEntity(tx, "tax_item", this.tax_item_id, "tax item");
        if (findTax) {
          this.tax_value = this.tax_value ? this.tax_value : findTax.tax_value;
        }
      }

      // handle offers item vendor
      if (this.offers_item_vendor_id) {
        const findOfferItemVendor = await validateEntity(
          tx,
          "offers_item_vendor",
          this.offers_item_vendor_id,
          "offers item vendor",
        );
      }
    }

    // upsert
    const result = await tx.offers_item_vendor_tax.upsert({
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
      reference: "offers_item_vendor_tax",
      reference_id: result.unique_id,
      action: existingData ? "update" : "add",
      created_by: this.created_by,
      version: newVersion,
    };

    const log = await new HandleLog(dataLog);
    const insertLog = await log.create(tx.logs);

    if (!insertLog.success) {
      throw new Error(insertLog.message);
    }

    return {
      success: true,
      message: result,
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
