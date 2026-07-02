import TableConfig from "../../config/TableConfig";
import { HelperDeleteFiles, HelperGetFiles, HelperInsertFiles } from "../../helper/HelperFiles";
import { HelperRefrenceTransaction } from "../../helper/HelperRefrenceTransaction";
import { RelationTransactionItem } from "../../helper/HelperTransactionItem";
import cleanObject from "../../libs/CleanObject";
import { DeleteFiles } from "../../libs/DeleteFiles";
import { GenerateDate, generatePricetagCode, GenerateString, GenerateUniqueCode } from "../../libs/HandleGenerate";
import { HandleVersion } from "../../libs/HandleVersion";
import { validateEntity } from "../../libs/ValidityEntity";
import TransactionsModel from "../../models/finance_management/TransactionsModel";
import { ServicesFiles } from "../Files";
import { HandleLog } from "../Log";
import { ServiceTransactionItems } from "./TransactionItems";

const model = TransactionsModel;
const config = TableConfig["transactions"];

export class ServiceTransactions {
  unique_id = "";
  unique_code = "";
  type = "";
  date = 0;
  description = "";
  amount = 0;
  payment_method = "";

  recipient_bank = "";
  recipient_bank_version = 0;

  account_bank_name = "";
  account_bank_number = "";
  account_bank_version = 0;

  account_id = "";
  account_name = "";
  account_version = 0;

  // to
  recipient_bank_to = "";
  recipient_bank_to_version = 0;

  account_bank_to_name = "";
  account_bank_to_number = "";
  account_bank_to_version = 0;

  account_to_id = "";
  account_to_name = "";
  account_to_version = 0;

  created_at = 0;
  created_by = "";
  updated_at = 0;
  version = 1;
  transaction_items = [];
  reference_transaction = [];

  files = [];
  type_file = "";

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
      const findFiles = await HelperGetFiles("transactions", existingData.unique_id);
      existingData.files = findFiles;

      if (existingData.transaction_items.length > 0) {
        for (const item of existingData.transaction_items) {
          await RelationTransactionItem(item);
        }
      }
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
      const findFiles = await HelperGetFiles("transactions", item.unique_id);
      item.files = findFiles;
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
    const generateDate = await GenerateDate();
    const existingData = await this.get();
    const newVersion = await HandleVersion(existingData);
    let savedFiles = [];
    const { transaction_items, reference_transaction, files, type_file, ...data } = this;
    data.version = +newVersion;
    try {
      // simpan path untuk rollback jika error
      savedFiles = files;

      if (data.date) data.date = +data.date;
      if (data.amount) data.amount = +data.amount;

      if (data.recipient_bank_version) data.recipient_bank_version = +data.recipient_bank_version;
      if (data.account_bank_version) data.account_bank_version = +data.account_bank_version;
      if (data.account_version) data.account_version = +data.account_version;

      if (data.recipient_bank_to_version) data.recipient_bank_to_version = +data.recipient_bank_to_version;
      if (data.account_bank_to_version) data.account_bank_to_version = +data.account_bank_to_version;
      if (data.account_to_version) data.account_to_version = +data.account_to_version;

      if (!existingData) {
        if (!data.type) throw new Error("trasanctions error : type is required");
      }

      if (!data.unique_id) {
        const uid = await GenerateString();
        data.unique_id = uid;
      }

      const oldType = existingData.type;
      const newType = data.type ?? existingData.type;
      const typeChanged = data.type && data.type !== oldType;

      const noCodeYet = !data.unique_code && !existingData.unique_code;

      if (noCodeYet || typeChanged) {
        let type;
        if (newType === "income") {
          type = "IN";
        } else if (newType === "expense") {
          type = "OUT";
        } else if (newType === "transfer") {
          type = "TF";
        }

        const Ucode = await generatePricetagCode(tx.transactions, `VT/${type}/TMP`.toUpperCase());
        data.unique_code = Ucode;
      }

      // Handle account
      if (data.account_id) {
        const findAccount = await tx.accounts.findUnique({ where: { unique_id: data.account_id } });
        if (!findAccount) {
          throw new Error(`Account with ID ${data.account_id} not found`);
        }
        data.account_name = data.account_name || findAccount.name;
        data.account_version = +(data.account_version || findAccount.version);
      }

      // Handle bank
      if (data.recipient_bank) {
        const findBank = await tx.bank_accounts.findUnique({ where: { unique_id: data.recipient_bank } });
        if (!findBank) {
          throw new Error(`Bank Account with ID ${data.recipient_bank} not found`);
        }
        data.account_bank_name = data.account_bank_name || findBank.account_name;
        data.account_bank_number = data.account_bank_number || findBank.account_number;
        data.account_bank_version = +(data.account_bank_version || findBank.version);

        data.recipient_bank_version = +(data.recipient_bank_version || findBank.version);
      }

      if (!existingData) {
        // Handle bank to
        if (data.recipient_bank_to) {
          const findBankTo = await validateEntity(tx, "bank_accounts", data.recipient_bank_to, "bank account");

          data.recipient_bank_to_version = +(data.recipient_bank_to_version || findBankTo.version);
          data.account_bank_to_name = data.account_bank_to_name || findBankTo.account_name;
          data.account_bank_to_number = data.account_bank_to_number || findBankTo.account_number;
          data.account_bank_to_version = +(data.account_bank_to_version || findBankTo.version);
        }

        // Handle account to
        if (data.account_to_id) {
          const findAccountTo = await validateEntity(tx, "accounts", data.account_to_id, "account");
          data.account_to_name = data.account_to_name || findAccountTo.name;
          data.account_to_version = +(data.account_to_version || findAccountTo.version);
        }
      }

      // upsert
      const result = await tx.transactions.upsert({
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

      // handle file
      await HelperInsertFiles(tx, files, result, "transactions", type_file);

      if (transaction_items?.length > 0) {
        for (const dataItem of transaction_items) {
          dataItem.transaction_id = result.unique_id;
          dataItem.created_by = data.created_by;

          const upsetTransactionItem = await new ServiceTransactionItems(dataItem).upsert(tx);
        }
      }

      // handle reference_transaction
      await HelperRefrenceTransaction(tx, reference_transaction, data, "transaction");

      // insert log
      const dataLog = {
        dataLog: data,
        reference: "transactions",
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

      const find = await tx.transactions.findUnique({
        where: { unique_id: result.unique_id },
        include: config.includes,
      });

      const findFiles = await HelperGetFiles("transactions", find.unique_id, tx);
      find.files = findFiles;

      return {
        success: true,
        message: find,
      };
    } catch (error) {
      if (savedFiles && savedFiles?.length >= 1) {
        for (const filePath of savedFiles) {
          await DeleteFiles(filePath.filename);
        }
      }

      throw new Error(`transaction error : Failed to upsert  ${error}`);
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

    const DeleteFiles = await HelperDeleteFiles("transactions", find.unique_id);

    return {
      success: true,
      message: "berhasil hapus",
    };
  }
}
