import TableConfig from "../../config/TableConfig";
import { HelperDelete } from "../../helper/HelperDelete";
import cleanObject from "../../libs/CleanObject";
import { GenerateDate, generatePricetagCode, GenerateString, GenerateUniqueCode } from "../../libs/HandleGenerate";
import { HandleVersion } from "../../libs/HandleVersion";
import BillItemModel from "../../models/finance_management/BillItemModel";
import { HandleLog } from "../Log";

const model = BillItemModel;
const config = TableConfig["bill_item"];

export class ServiceBillItem {
  unique_id = "";
  unique_code = "";
  bill_id = "";
  item_id = "";
  item_name = "";
  item_version = 0;
  quantity = 0;
  unit_price = 0;
  amount = 0;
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

    if (data.is_deleted) data.is_deleted = JSON.parse(data.is_deleted);

    if (data.is_deleted && existingData) {
      const hapusData = { unique_id: existingData.unique_id, created_by: data.created_by };
      const hapus = await HelperDelete(tx, "bill_item", hapusData, true);

      if (hapus.success) {
        return {
          success: true,
          message: hapus.message,
        };
      } else {
        throw new Error(`error delete item : ${hapus.message}`);
      }
    }

    if (this.quantity) this.quantity = +this.quantity;
    if (this.unit_price) this.unit_price = +this.unit_price;
    if (this.amount) this.amount = +this.amount;

    if (!existingData) {
      if (!this.bill_id) throw new Error("bill item error : bill_id tidak boleh kosong");
    }

    // handle bill
    if (this.bill_id) {
      const findBill = await tx.bills.findUnique({ where: { unique_id: this.bill_id } });
      if (!findBill) throw new Error("bill item error : bill_id tidak ditemukan");
    }

    // // handle catalogue
    // if (this.item_id) {
    //   const findCatalogue = await tx.catalogues.findUnique({ where: { unique_id: this.item_id } });
    //   if (!findCatalogue) throw new Error("bill item error : catalogue tidak ditemukan");

    //   this.item_name = this.item_name ? this.item_name : findCatalogue.name;
    // }

    if (!this.unique_id) {
      const uid = await GenerateString();
      this.unique_id = uid;
    }

    if (!this.unique_code && !existingData.unique_code) {
      const Ucode = await GenerateUniqueCode("BILL ITEM");
      this.unique_code = Ucode;
    }

    // upsert
    const result = await tx.bill_item.upsert({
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
      reference: "bill_item",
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
