import cleanObject from "../../libs/CleanObject";
import { GenerateDate, GenerateString, GenerateUniqueCode } from "../../libs/HandleGenerate";
import { HandleVersion } from "../../libs/HandleVersion";
import BillItemModel from "../../models/finance_management/BillItemModel";
import ps from "../../models/PrismaModel";
import { HandleLog } from "../Log";

const model = BillItemModel;

export class ServiceBillItem {
  unique_id = "";
  unique_code = "";
  bill_id = "";
  po_item_id = "";
  catalogue_id = "";
  catalogue_name = "";
  catalogue_version = 0;
  quantity = 0;
  unit_price = 0;
  amount = 0;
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
      include: {
        catalogue: true,
        purchase_order_item: true,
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
        purchase_order_item: true,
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
    this.version = +newVersion;

    if (this.catalogue_version) this.catalogue_version = +this.catalogue_version;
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

    // handle po item id
    if (this.po_item_id) {
      const findBill = await tx.purchase_order_item.findUnique({ where: { unique_id: this.po_item_id } });
      if (!findBill) throw new Error("bill item error : po_item_id tidak ditemukan");
    }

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
