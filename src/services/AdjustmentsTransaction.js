import { GenerateDate, generatePricetagCode, GenerateString, GenerateUniqueCode } from "../libs/HandleGenerate";
import { HandleLog } from "./Log";
import ps from "../models/PrismaModel";
import { HandleVersion } from "../libs/HandleVersion";
import cleanObject from "../libs/CleanObject";
import AdjustmentsTransactionModel from "../models/AdjustmentsTransactionModel";
import TableConfig from "../config/TableConfig";
import { ServiceRefrenceTransaction } from "./RefrenceTransaction";
import { ServiceAccountMapping } from "./AccountMapping";

const model = AdjustmentsTransactionModel;
const config = TableConfig["adjustments_transaction"];

export class ServiceAdjustmentsTransaction {
  unique_id = "";
  unique_code = "";
  name = "";
  type = "";
  category = "";
  default_value = 0;
  operator = "";
  allow_party = false;
  version = 0;
  created_by = "";
  reference_transaction = [];
  account_mappings = [];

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
    const { reference_transaction, account_mappings, ...data } = this;
    data.version = +newVersion;

    if (data.default_value) data.default_value = +data.default_value;
    if (data.allow_party) data.allow_party = JSON.parse(data.allow_party);

    if (data.name) {
      const findName = await tx.adjustments_transaction.findFirst({
        where: {
          name: data.name,
        },
      });

      if (findName) {
        return {
          success: true,
          message: findName,
        };
      }
    }

    if (!data.unique_id) {
      const uid = await GenerateString();
      data.unique_id = await uid;
    }

    if (!data.unique_code && !existingData.unique_code) {
      const Ucode = await GenerateUniqueCode("ADJ_TRX");
      data.unique_code = Ucode;
    }

    // if (!data.unique_code && !existingData.unique_code) {
    //   const Ucode = await generatePricetagCode(tx.adjustments_transaction, `ADJTRS/TMP`.toUpperCase());
    //   data.unique_code = Ucode;
    // }

    // upsert
    const result = await tx.adjustments_transaction.upsert({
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
    });

    if (!result) {
      throw new Error(`Failed to upsert  ${result}`);
    }

    if (account_mappings?.length > 0) {
      for (const mapping of account_mappings) {
        mapping.created_by = data.created_by;
        mapping.reference = "adjustments_transaction";
        mapping.reference_id = result.unique_id;

        await new ServiceAccountMapping(mapping).upsert(tx);
      }
    }

    if (reference_transaction && reference_transaction.length >= 1) {
      for (const e of reference_transaction) {
        e.adjustment_id = result.unique_id;
        e.adjustment_version = result.version;

        const UpsertRefTransaction = await new ServiceRefrenceTransaction(e).upsert(tx);
      }
    }

    // insert log
    const dataLog = {
      dataLog: data,
      reference: "adjustments_transaction",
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

    const find = await tx.adjustments_transaction.findUnique({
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
