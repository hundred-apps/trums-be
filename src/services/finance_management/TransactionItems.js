import TableConfig from "../../config/TableConfig";
import { HelperDelete } from "../../helper/HelperDelete";
import { HelperGetFiles, HelperInsertFiles } from "../../helper/HelperFiles";
import { RelationTransactionItem } from "../../helper/HelperTransactionItem";
import cleanObject from "../../libs/CleanObject";
import { DeleteFiles } from "../../libs/DeleteFiles";
import { GenerateDate, GenerateString, GenerateUniqueCode } from "../../libs/HandleGenerate";
import { HandleVersion } from "../../libs/HandleVersion";
import { validateEntity } from "../../libs/ValidityEntity";
import TransactionItemsModel from "../../models/finance_management/TransactionItemsModel";
import { HandleLog } from "../Log";
import { ServiceTransactionItemReference } from "../TransactionItemReference";
import { ServiceInvoices } from "./Invoices";

const model = TransactionItemsModel;
const config = TableConfig["transaction_items"];

export class ServiceTransactionItems {
  unique_id = "";
  transaction_id = "";
  reference = "";
  reference_id = "";
  reference_value = "";
  description = "";
  quantity = 0;
  price_per_unit = 0;
  amount = 0;
  party = "";
  party_id = "";
  account_id = "";

  created_by = "";
  files = [];
  type_file = "";
  is_deleted = false;
  transaction_item_reference = [];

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

    if (!existingData) {
      return false;
    }

    await RelationTransactionItem(existingData);

    const findFiles = await HelperGetFiles("transaction_items", existingData.unique_id);
    existingData.files = findFiles;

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

    if (get.length > 0) {
      for (const item of get) {
        const findFiles = await HelperGetFiles("transaction_items", item.unique_id);
        item.files = findFiles;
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
    let savedFiles = [];

    try {
      const generateDate = await GenerateDate();
      const existingData = await this.get();
      const newVersion = await HandleVersion(existingData);
      const { files, transaction_item_reference, type_file, ...data } = this;
      savedFiles = files;

      if (data.is_deleted) data.is_deleted = JSON.parse(data.is_deleted);

      if (data.is_deleted && existingData) {
        const hapusData = { unique_id: existingData.unique_id, created_by: data.created_by };
        const hapus = await HelperDelete(tx, "transaction_items", hapusData, true);

        if (hapus.success) {
          return {
            success: true,
            message: hapus.message,
          };
        } else {
          throw new Error(`error delete item : ${hapus.message}`);
        }
      }

      data.version = +newVersion;

      if (!data.unique_id) {
        const uid = await GenerateString();
        data.unique_id = uid;
      }

      if (data.quantity) data.quantity = +data.quantity;
      if (data.price_per_unit) data.price_per_unit = +data.price_per_unit;
      if (data.amount) data.amount = +data.amount;

      if (data.reference) {
        if (data.reference === "invoice") {
          if (data.reference_id) {
            // cek invoice sekarang
            const findInvoice = await tx.invoices.findUnique({
              where: { unique_id: data.reference_id },
            });

            if (!findInvoice) {
              throw new Error("Invoice tidak ditemukan");
            }

            // track pembayaran invoice apakah pernah ada bayar
            const PaymentInvoiceBefore = await tx.transaction_items.findMany({
              where: { reference_id: data.reference_id },
            });

            // jumlahkan pembayaran sebelumnya
            let totalBefore = 0;

            if (PaymentInvoiceBefore.length > 0) {
              totalBefore = PaymentInvoiceBefore.reduce((acc, item) => {
                return acc + (item.amount || 0);
              }, 0);
            }

            // total setelah pembayaran sekarang
            const totalNow = Number(totalBefore) + Number(data.amount);

            if (totalNow >= Number(findInvoice.total_amount)) {
              await new ServiceInvoices({
                unique_id: data.reference_id,
                status: "paid",
                created_by: data.created_by,
              }).upsert(tx);
            }
          }
        } else if (data.reference === "po" || data.reference === "so") {
          const findParty = await validateEntity(tx, "purchase_order", data.reference_id, `${data.reference}`);
        }
      }

      if (data.party) {
        const findParty = await validateEntity(tx, "contacts", data.party_id, "party ");
      }

      if (data.account_id) {
        const findAccount = await validateEntity(tx, "accounts", data.account_id, "account ");
      }

      // upsert
      const result = await tx.transaction_items.upsert({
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

      if (transaction_item_reference?.length > 0) {
        for (const element of transaction_item_reference) {
          element.transaction_item_id = await result.unique_id;
          element.created_by = await data.created_by;

          await new ServiceTransactionItemReference(element).upsert(tx);
        }
      }

      // handle file
      await HelperInsertFiles(tx, files, result, "transaction_items", type_file);

      // insert log
      const dataLog = {
        dataLog: data,
        reference: "transaction_items",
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

      return {
        success: true,
        message: result,
      };
    } catch (error) {
      if (savedFiles && savedFiles?.length >= 1) {
        for (const filePath of savedFiles) {
          await DeleteFiles(filePath.filename);
        }
      }

      throw new Error(`transaction item error : Failed to upsert  ${error}`);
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
