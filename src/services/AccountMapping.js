import TableConfig from "../config/TableConfig";
import { findReferenceAccountMapping } from "../helper/HelperAccountMapping";
import cleanObject from "../libs/CleanObject";
import { GenerateDate, GenerateString } from "../libs/HandleGenerate";
import { HandleVersion } from "../libs/HandleVersion";
import { validateEntity } from "../libs/ValidityEntity";
import AccountMappingModel from "../models/AccountMappingModel";
import AccountRoleModel from "../models/AccountRoleModel";
import AdjustmentsTransactionModel from "../models/AdjustmentsTransactionModel";
import CataloguesModel from "../models/CataloguesModel";
import ps from "../models/PrismaModel";
import { HandleLog } from "./Log";

const model = AccountMappingModel;
const config = TableConfig["account_mappings"];

export class ServiceAccountMapping {
  unique_id = "";
  reference = "";
  reference_id = "";
  account_role_id = "";
  account_id = "";

  created_by = "";
  version = 0;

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

    await findReferenceAccountMapping(existingData);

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

    if (get?.length >= 1) {
      for (const e of get) {
        await findReferenceAccountMapping(e);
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

    if (this.reference) {
      if (this.reference === "catalogues") {
        const findCatalogue = await validateEntity(tx, "catalogues", this.reference_id, "catalogue");
      } else if (this.reference === "adjustments_transaction") {
        // const findCatalogue = await validateEntity(
        //   tx,
        //   "adjustments_transaction",
        //   this.reference_id,
        //   "adjustments_transaction",
        // );
      }
    }

    if (this.account_role_id) {
      const findAccountRole = await validateEntity(tx, "account_roles", this.account_role_id, "account_role");
    }

    if (this.account_id) {
      const findAccount = await validateEntity(tx, "accounts", this.account_id, "account");
    }

    if (!this.unique_id) {
      const uid = await GenerateString();
      this.unique_id = uid;
    }

    // upsert
    const result = await tx.account_mappings.upsert({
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

    if (!result) throw new Error(`Failed to upsert  ${result}`);

    // insert log
    const dataLog = {
      dataLog: this,
      reference: "account_mappings",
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
