import { GenerateDate, GenerateString } from "../libs/HandleGenerate";
import { HandleLog } from "./Log";
import ps from "../models/PrismaModel";
import BankAccountsModel from "../models/BankAccountsModel";
import BanksModel from "../models/BankModel";
import { ServiceBanks } from "./Banks";
import { HandleVersion } from "../libs/HandleVersion";
import cleanObject from "../libs/CleanObject";
import { validateEntity } from "../libs/ValidityEntity";

const model = BankAccountsModel;

export class ServiceBankAccounts {
  unique_id = "";
  bank_id = "";
  bank_name = "";
  account_id = "";
  account_name = "";
  account_number = "";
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
        people: true,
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
        people: true,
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

    if (!this.unique_id) {
      const uid = await GenerateString();
      this.unique_id = uid;
    }

    if (!existingData) {
      if (this.account_id) {
        const findAccount = await validateEntity(tx, "accounts", this.account_id, "account ");

        this.account_name = this.account_name ? this.account_name : findAccount.name;
        this.account_number = this.account_number ? this.account_number : findAccount.code;
      }
    }

    // Handle banks insertion
    if (!this.bank_id) {
      if (this.bank_name) {
        const banks = await this.handleBanks(this.bank_name, this.created_by);

        this.bank_id = await banks.unique_id;
      }
    } else {
      if (!existingData) {
        const findBank = await validateEntity(tx, "banks", this.bank_id, "bank");
        this.bank_name = findBank.bank_name;
      }
    }

    // const upsert = await ps.$transaction(async (tx) => {
    // upsert
    const result = await tx.bank_accounts.upsert({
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
      reference: "bank_accounts",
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

    // });

    return {
      success: true,
      message: result,
    };
  }

  // handle banks
  async handleBanks(bankName, createdBy) {
    const find = await BanksModel.findMany();
    const existingCatalogue = find.find((e) => e.bank_name?.trim().toLowerCase() === bankName?.trim().toLowerCase());

    if (existingCatalogue) {
      return existingCatalogue;
    } else {
      const dataBanks = {
        bank_name: bankName,
        created_by: createdBy,
      };

      const banks = new ServiceBanks(dataBanks);
      const upsert = await banks.upsert();

      return upsert.message;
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
