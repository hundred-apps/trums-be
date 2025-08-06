import cleanObject from "../../libs/CleanObject";
import { GenerateDate, GenerateString, GenerateUniqueCode } from "../../libs/HandleGenerate";
import { HandleVersion } from "../../libs/HandleVersion";
import InvoiceItemModel from "../../models/finance_management/InvoiceItemModel";
import ps from "../../models/PrismaModel";
import { HandleLog } from "../Log";
import { ServiceInvoiceTax } from "./InvoiceTax";

const model = InvoiceItemModel;

export class ServiceInvoiceItem {
  unique_id = "";
  unique_code = "";
  invoice_id = "";
  invoice_version = 0;
  catalogue_id = "";
  catalogue_version = 0;
  catalogue_name = "";
  pricelist_id = "";
  pricelist_varian_name = "";
  pricelist_varian_value = "";
  pricelist_varian_id = "";
  uom = "";
  quantity = 0;
  price = 0;
  total_amount = 0;
  created_by = "";
  invoice_tax = {};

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
      include: {
        catalogue: true,
        invoice_tax: true,
        pricelist: true,
        pricelist_variant: true,
      },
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
      include: {
        catalogue: true,
        invoice_tax: true,
        pricelist: true,
        pricelist_variant: true,
      },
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
    const { invoice_tax, ...data } = this;

    data.version = +newVersion;

    if (!data.unique_id) {
      const uid = await GenerateString();
      data.unique_id = uid;
    }

    if (!data.unique_code && !existingData.unique_code) {
      const Ucode = await GenerateUniqueCode("INVOICE ITEM");

      data.unique_code = await Ucode;
    }

    // upsert
    const result = await tx.invoice_item.upsert({
      where: {
        unique_id: data.unique_id,
      },
      update: {
        ...data,
        updated_at: generateDate,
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

    const isInvoiceTaxEmpty = !invoice_tax || Object.keys(invoice_tax).length === 0;

    if (!isInvoiceTaxEmpty) {
      invoice_tax.invoice_item_id = result.unique_id;
      invoice_tax.created_by = data.created_by;

      const upsetInvoiceItem = await new ServiceInvoiceTax(invoice_tax).upsert(tx);
    }

    // insert log
    const dataLog = {
      dataLog: data,
      reference: "invoice_item",
      reference_id: result.unique_id,
      action: existingData ? "update" : "add",
      created_by: data.created_by,
      version: +newVersion,
    };

    const log = await new HandleLog(dataLog);

    const insertLog = await log.create(tx.logs);

    if (!insertLog.success) {
      throw new Error(insertLog.message);
    }

    const find = await tx.invoice_item.findUnique({
      where: { unique_id: result.unique_id },
      include: { invoice_tax: true },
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
