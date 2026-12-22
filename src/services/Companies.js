import { GenerateDate, generatePricetagCode, GenerateString, GenerateUniqueCode } from "../libs/HandleGenerate";
import { HandleLog } from "./Log";
import CompaniesModel from "../models/CompaniesModel";
import { withTransaction } from "../models/PrismaModel";
import { HandleVersion } from "../libs/HandleVersion";
import cleanObject from "../libs/CleanObject";

const model = CompaniesModel;

export class ServiceCompanies {
  unique_id = "";
  unique_code = "";
  logo = "";
  name = "";
  phone = "";
  email = "";
  tax_id = "";
  description = "";
  version = 0;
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
    });

    return {
      current_page: parseInt(page),
      total_page: Math.ceil(totalData / limit), // Gunakan total data
      total_data: totalData, // Total data dari query count
      query: get,
    };
  }

  async upsert(transaction) {
    const generateDate = await GenerateDate();
    const existingData = await this.get();
    const newVersion = await HandleVersion(existingData);
    this.version = +newVersion;

    if (!this.unique_id) {
      const uid = await GenerateString();
      this.unique_id = await uid;
    }

    if (!this.unique_code && !existingData.unique_code) {
      const Ucode = await GenerateUniqueCode("COMPANY");
      this.unique_code = Ucode;
    }

    const upsert = await withTransaction(transaction, async (tx) => {
      // if (!this.unique_code && !existingData.unique_code) {
      //   const Ucode = await generatePricetagCode(tx.companies, `CMP/TMP`.toUpperCase());
      //   this.unique_code = Ucode;
      // }

      // upsert
      const result = await tx.companies.upsert({
        where: {
          unique_id: this.unique_id,
        },
        update: {
          ...this,
          updated_at: generateDate,
          version: newVersion,
          created_by: undefined,
        },
        create: {
          ...this,
          created_at: generateDate,
          updated_at: generateDate,
          version: newVersion,
        },
      });

      if (!result) {
        throw new Error(`Failed to upsert  ${result}`);
      }

      // insert log
      const dataLog = {
        dataLog: this,
        reference: "companies",
        reference_id: result.unique_id,
        action: existingData ? "update" : "add",
        created_by: this.created_by,
        version: newVersion,
      };

      const log = await new HandleLog(dataLog);

      const insertLog = await log.create(tx.logs);

      if (!insertLog.success) {
        throw new Error(insertLog.message);
      }

      return result;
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
