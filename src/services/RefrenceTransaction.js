import { GenerateDate, GenerateString, GenerateUniqueCode } from "../libs/HandleGenerate";
import { HandleLog } from "./Log";
import ps from "../models/PrismaModel";
import { HandleVersion } from "../libs/HandleVersion";
import cleanObject from "../libs/CleanObject";
import TableConfig from "../config/TableConfig";
import ReferenceTransactionAdjustmentModel from "../models/ReferenceTransactionAdjustmentModel";
import { validateEntity } from "../libs/ValidityEntity";
import { GetRefTransaction } from "../helper/HelperRefrenceTransaction";

const model = ReferenceTransactionAdjustmentModel;
const config = TableConfig["reference_transaction_adjustment"];

export class ServiceRefrenceTransaction {
  unique_id = "";
  reference = "";
  reference_id = "";
  adjustment_id = "";
  adjustment_version = 1;
  value = 0;
  amount = 0;
  party_type = "";
  party_id = ""; // relasi tapi dynamic seperti refrence
  type = "";
  description = "";
  include = true;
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
      include: config.includes,
    });

    if (existingData) {
      await GetRefTransaction(existingData);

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

    if (get && get.length > 0) {
      for (const item of get) {
        await GetRefTransaction(item);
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
    this.version = +newVersion;

    if (this.value) this.value = +this.value;
    if (this.amount) this.amount = +this.amount;
    if (this.include) this.include = JSON.parse(this.include);
    if (this.adjustment_version) this.adjustment_version = +this.adjustment_version;

    if (!this.unique_id) {
      const uid = await GenerateString();
      this.unique_id = await uid;
    }

    if (this.adjustment_id && !existingData) {
      const FindAdjust = await validateEntity(
        tx,
        "adjustments_transaction",
        this.adjustment_id,
        "reference_transaction error : adjustments_transaction_id",
      );
      this.adjustment_version = this.adjustment_version ? +this.adjustment_version : FindAdjust.version;
    }

    // upsert
    const result = await tx.reference_transaction_adjustment.upsert({
      where: {
        unique_id: this.unique_id,
      },
      update: {
        ...this,
        updated_at: generateDate,
        version: newVersion,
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
      reference: "reference_transaction_adjustment",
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
