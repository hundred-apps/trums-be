import TableConfig from "../../config/TableConfig";
import cleanObject from "../../libs/CleanObject";
import { DeleteFiles } from "../../libs/DeleteFiles";
import { GenerateDate, GenerateString } from "../../libs/HandleGenerate";
import { HandleVersion } from "../../libs/HandleVersion";
import { validateEntity } from "../../libs/ValidityEntity";
import PurchaseOrderBankModel from "../../models/scm/PurchaseOrderBankModel";
import { HandleLog } from "../Log";

const model = PurchaseOrderBankModel;
const config = TableConfig["purchase_order_bank"];

export class ServicePurchaseOrderBank {
  unique_id = "";
  reference = "";
  reference_id = "";
  bank_account_id = "";
  bank_account_name = "";
  bank_account_version = 0;
  version = 1;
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

    if (existingData) {
      return existingData;
    } else {
      return false;
    }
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

    const enrichedData = [];
    for (const item of get) {
      enrichedData.push(item);
    }

    return {
      current_page: parseInt(page),
      total_page: Math.ceil(totalData / limit), // Gunakan total data
      total_data: totalData, // Total data dari query count
      query: enrichedData,
    };
  }

  async upsert(tx) {
    try {
      const generateDate = await GenerateDate();
      const existingData = await this.get();
      const newVersion = await HandleVersion(existingData);
      const { ...data } = this;
      data.version = +newVersion;

      if (!data.unique_id) {
        const generateId = await GenerateString();
        data.unique_id = generateId;
      }

      if (data.bank_account_version) data.bank_account_version = +data.bank_account_version;

      if (!existingData) {
        if (data.bank_account_id) {
          const findBank = await validateEntity(tx, "bank_accounts", data.bank_account_id, "bank accounts");
          data.bank_account_name = data.bank_account_name ?? findBank.bank_name;
          data.bank_account_version = data.bank_account_version ?? findBank.version;
        }

        if (data.reference === "purchase_order") {
          const findPo = await validateEntity(tx, "purchase_order", data.reference_id, "purchase order");
        } else if (data.reference === "invoice") {
          const findInvoice = await validateEntity(tx, "invoices", data.reference_id, "invoice");
        }
      }

      // upsert
      const result = await tx.purchase_order_bank.upsert({
        where: {
          unique_id: data.unique_id,
        },
        update: {
          ...data,
          updated_at: generateDate,
          version: newVersion,
          created_by: undefined,
        },
        create: {
          ...data,
          created_at: generateDate,
          updated_at: generateDate,
          version: newVersion,
        },
        include: config.includes,
      });

      if (!result) {
        throw new Error(`Failed to upsert  ${result}`);
      }

      // insert log
      const dataLog = {
        dataLog: data,
        reference: "purchase_order_bank",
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

      const find = await tx.purchase_order_bank.findUnique({
        where: { unique_id: data.unique_id },
        include: config.includes,
      });

      return {
        success: true,
        message: find,
      };
    } catch (error) {
      throw new Error(`purchase order bank error : Failed to upsert  ${error}`);
    }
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
