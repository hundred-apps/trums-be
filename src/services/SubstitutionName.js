import { GenerateString } from "../libs/HandleGenerate";
import { HandleLog } from "./Log";
import cleanObject from "../libs/CleanObject";
import { validateEntity } from "../libs/ValidityEntity";
import TableConfig from "../config/TableConfig";
import CataloguesSubtitution from "../models/CataloguesSubsitutionModel";
import CataloguesModel from "../models/CataloguesModel";
import SubstitutionNameModel from "../models/SubstitutionNameModel";

const model = SubstitutionNameModel;
const config = TableConfig["substitution_name"];

export class ServiceSubstitutionName {
  unique_id = "";
  subtitution_id = "";
  name = "";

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
      include: config.includes || {},
    });

    // const ids = await getCatalogueWithSubstitution(this.unique_id);
    // [1, 2, 3, 6]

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
      include: config.includes || {},
    });

    return {
      current_page: parseInt(page),
      total_page: Math.ceil(totalData / limit), // Gunakan total data
      total_data: totalData, // Total data dari query count
      query: get,
    };
  }

  async upsert(tx) {
    const existingData = await this.get();

    if (!this.unique_id) {
      const uid = await GenerateString();
      this.unique_id = await uid;
    }

    // const findCatSubs = await validateEntity(
    //   tx,
    //   "catalogues_substitutions",
    //   this.substitution_id,
    //   "substitution",
    //   "subtitution_id",
    // );

    // upsert
    const result = await tx.substitution_name.upsert({
      where: {
        unique_id: this.unique_id,
      },
      update: {
        ...this,
      },
      create: {
        ...this,
      },
    });

    if (!result) {
      throw new Error(`Failed to upsert  ${result}`);
    }

    // insert log
    const dataLog = {
      dataLog: this,
      reference: "substitution_name",
      reference_id: result.unique_id,
      action: existingData ? "update" : "add",
      created_by: this.created_by,
      version: 1,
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
