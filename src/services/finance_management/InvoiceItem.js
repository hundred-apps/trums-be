import TableConfig from "../../config/TableConfig";
import { HelperDelete } from "../../helper/HelperDelete";
import { HelperInvoiceItemRefence } from "../../helper/HelperInvoice";
import { HelperUnit } from "../../helper/HelperUnits";
import cleanObject from "../../libs/CleanObject";
import { GenerateDate, generatePricetagCode, GenerateString, GenerateUniqueCode } from "../../libs/HandleGenerate";
import { HandleVersion } from "../../libs/HandleVersion";
import { validateEntity } from "../../libs/ValidityEntity";
import InvoiceItemModel from "../../models/finance_management/InvoiceItemModel";
import { HandleLog } from "../Log";
import { ServiceInvoiceTax } from "./InvoiceTax";

const model = InvoiceItemModel;
const config = TableConfig["invoice_item"];

export class ServiceInvoiceItem {
  unique_id = "";
  unique_code = "";
  invoice_id = "";
  invoice_version = 0;
  item_id = "";
  item_version = 0;
  item_name = "";
  inventory_movement_item_id = "";
  inventory_movement_item_version = 0;
  unit_id = "";
  unit_name = "";
  quantity = 0;
  price = 0;
  total_amount = 0;
  created_by = "";
  invoice_tax = {};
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

    if (existingData?.item_id && existingData?.invoice?.reference) {
      const item = await HelperInvoiceItemRefence(existingData, existingData.invoice.reference);
    }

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

    for (const e of get) {
      if (e?.item_id && e?.invoice?.reference) {
        const item = await HelperInvoiceItemRefence(e, e.invoice.reference);
      }
    }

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
    const { invoice_tax, files, ...data } = this;
    data.version = +newVersion;

    if (data.is_deleted) data.is_deleted = JSON.parse(data.is_deleted);

    if (data.is_deleted && existingData) {
      const hapusData = { unique_id: existingData.unique_id, created_by: data.created_by };
      const hapus = await HelperDelete(tx, "invoice_item", hapusData, true);

      if (hapus.success) {
        return {
          success: true,
          message: hapus.message,
        };
      } else {
        throw new Error(`error delete item : ${hapus.message}`);
      }
    }

    if (data.invoice_version) data.invoice_version = +data.invoice_version;
    if (data.quantity) data.quantity = +data.quantity;
    if (data.price) data.price = +data.price;
    if (data.total_amount) data.total_amount = +data.total_amount;
    if (data.invoice_version) data.invoice_version = +data.invoice_version;
    if (data.item_version) data.item_version = +data.item_version;
    if (data.inventory_movement_item_version)
      data.inventory_movement_item_version = +data.inventory_movement_item_version;

    // handle catalogue
    if (data.item_id) {
      const findCatalogue = await tx.catalogues.findUnique({ where: { unique_id: data.item_id } });
      if (!findCatalogue) throw new Error(`invoice item error : item ${data.item_id} tidak ditemukan`);

      data.item_name = data.item_name ? data.item_name : findCatalogue.name;
      data.item_version = data.item_version ? +data.item_version : +findCatalogue.version;
    }

    // handle unit
    // if (data.unit_id) {
    //   const findUnit = await tx.units.findUnique({ where: { unique_id: data.unit_id } });
    //   if (!findUnit) throw new Error("invoice item error : unit tidak ditemukan");

    //   data.unit_name = data.unit_name ? data.unit_name : findUnit.name;
    // }

    const units = await HelperUnit(tx, data);
    if (units) delete data.unit_version;

    if (!data.unique_id) {
      const uid = await GenerateString();
      data.unique_id = uid;
    }

    if (!data.unique_code && !existingData.unique_code) {
      const Ucode = await GenerateUniqueCode("INVOICE ITEM");
      data.unique_code = await Ucode;
    }

    if (data.inventory_movement_item_id && !existingData) {
      const findInventoryMovementItem = await validateEntity(
        tx,
        "inventory_movement_item",
        data.inventory_movement_item_id,
        "inventory_movement_item",
      );
      data.inventory_movement_item_version = data.inventory_movement_item_version
        ? +data.inventory_movement_item_version
        : +findInventoryMovementItem.version;
    }

    // upsert
    const result = await tx.invoice_item.upsert({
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
