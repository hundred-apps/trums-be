import cleanObject from "../../libs/CleanObject";
import { GenerateDate, GenerateString, GenerateUniqueCode } from "../../libs/HandleGenerate";
import { HandleVersion } from "../../libs/HandleVersion";
import BillsModel from "../../models/finance_management/BillsModel";
import ps from "../../models/PrismaModel";
import { HandleLog } from "../Log";
import { ServiceBillItem } from "./BillItem";
const model = BillsModel;

export class ServiceBills {
  unique_id = "";
  unique_code = "";
  vendor_id = "";
  vendor_name = "";
  address_id = "";
  address_version = 0;
  bill_date = 0;
  posted_date = 0;
  to = "";
  to_name = "";
  to_version = 0;
  to_address_id = 0;
  to_address_version = 0;
  order_reference = "";
  recipient_bank = 0;
  account_bank_name = "";
  account_bank_number = "";
  due_date = 0;
  tempo = false;
  payment_term_id = "";
  payment_term_value = 0;
  payment_term_unit = "";
  payment_method = 0;
  status = "";
  created_by = "";
  bill_items = [];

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
        address: true,
        payment_term: true,
        bill_item: {
          include: {
            catalogue: true,
          },
        },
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
        address: true,
        payment_term: true,
      },
    });

    return {
      current_page: parseInt(page),
      total_page: Math.ceil(totalData / limit), // Gunakan total data
      total_data: totalData, // Total data dari query count
      query: get,
    };
  }

  async upsert() {
    const generateDate = await GenerateDate();
    const existingData = await this.get();
    const newVersion = await HandleVersion(existingData);
    const { bill_items, ...data } = this;
    data.version = +newVersion;

    if (data.address_version) data.address_version = +data.address_version;
    if (data.bill_date) data.bill_date = +data.bill_date;
    if (data.posted_date) data.posted_date = +data.posted_date;
    if (data.to_version) data.to_version = +data.to_version;
    if (data.to_address_id) data.to_address_id = +data.to_address_id;
    if (data.to_address_version) data.to_address_version = +data.to_address_version;
    if (data.recipient_bank) data.recipient_bank = +data.recipient_bank;
    if (data.due_date) data.due_date = +data.due_date;
    if (data.payment_term_value) data.payment_term_value = +data.payment_term_value;
    if (data.payment_method) data.payment_method = +data.payment_method;
    if (data.tempo) data.tempo = data.tempo === "true";

    if (!data.unique_id) {
      const uid = await GenerateString();
      data.unique_id = uid;
    }

    if (!data.unique_code && !existingData.unique_code) {
      const Ucode = await GenerateUniqueCode("BILL");

      data.unique_code = await Ucode;
    }

    const upsert = await ps.$transaction(async (tx) => {
      // upsert
      const result = await tx.bills.upsert({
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

      if (bill_items?.length > 0) {
        for (const dataItem of bill_items) {
          dataItem.bill_id = result.unique_id;
          dataItem.created_by = data.created_by;

          const upsetBillItem = await new ServiceBillItem(dataItem).upsert(tx);
        }
      }

      // insert log
      const dataLog = {
        dataLog: data,
        reference: "bills",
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

      return await tx.bills.findUnique({
        where: { unique_id: result.unique_id },
        include: {
          bill_item: {
            include: {
              catalogue: true,
            },
          },
        },
      });
    });

    return {
      success: true,
      message: upsert,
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
