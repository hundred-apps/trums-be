import { GenerateDate, GenerateString } from "../libs/HandleGenerate";
import { HandleLog } from "./Log";
import OfferItemVendorModel from "../models/OfferItemModel";
import { HandleVersion } from "../libs/HandleVersion";
import cleanObject from "../libs/CleanObject";
import TableConfig from "../config/TableConfig";
import { validateEntity } from "../libs/ValidityEntity";
import { ServiceOfferItemVendorTax } from "./OfferItemVendorTax";
import { HelperCatalogue } from "../helper/HelperCatalogues";

const model = OfferItemVendorModel;
const config = TableConfig["offers_item_vendor"];

export class ServiceOfferItemVendor {
  unique_id = "";
  catalogue_id = "";
  offer_id = "";
  quantity = 0;
  price = 0;
  warranty = 0;
  warranty_unit = "";
  discount = 0;
  discount_unit = "";
  version = 0;
  created_by = "";
  offers_item_vendor_tax = [];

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
    const { offers_item_vendor_tax, ...data } = this;
    data.version = +newVersion;

    if (!existingData) {
      // if (!data.catalogue_id) throw new Error(`offer item vendor error : catalogue_id harus di isi`);
      if (!data.offer_id) throw new Error(`offer item vendor error : offer_id harus di isi`);
    }

    if (data.quantity) data.quantity = +data.quantity;
    if (data.price) data.price = +data.price;
    if (data.warranty) data.warranty = +data.warranty;
    if (data.discount) data.discount = +data.discount;

    if (!data.unique_id) {
      const generateId = await GenerateString();
      data.unique_id = generateId;
    }

    if (data.offer_id && !existingData) {
      const findOffer = await validateEntity(tx, "offers", data.offer_id, "offer");
    }

    // catalogue
    let UpsertCatalogue = await HelperCatalogue(tx, data);
    delete data.catalogue_name;
    delete data.catalogue_version;
    delete data.catalogue_sn;

    // upsert
    const result = await tx.offers_item_vendor.upsert({
      where: {
        unique_id: data.unique_id,
      },
      update: {
        ...data,
        updated_at: generateDate,
        created_by: undefined,
      },
      create: {
        ...data,
        created_at: generateDate,
        updated_at: generateDate,
      },
    });

    if (!result) {
      throw new Error(`Failed to upsert  ${result}`);
    }

    if (offers_item_vendor_tax && offers_item_vendor_tax.length > 0) {
      for (const dataItemTax of offers_item_vendor_tax) {
        dataItemTax.offers_item_vendor_id = result.unique_id;
        dataItemTax.created_by = data.created_by;
        const upsertCondition = await new ServiceOfferItemVendorTax(dataItemTax).upsert(tx);
      }
    }

    // insert log
    const dataLog = {
      dataLog: data,
      reference: "offers_item_vendor",
      reference_id: result.unique_id,
      action: existingData ? "update" : "add",
      created_by: data.created_by,
      version: newVersion,
    };

    const log = await new HandleLog(dataLog);
    const insertLog = await log.create(tx.logs);

    if (!insertLog.success) {
      throw new Error(insertLog.message);
    }

    const find = await tx.offers_item_vendor.findUnique({
      where: { unique_id: result.unique_id },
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
