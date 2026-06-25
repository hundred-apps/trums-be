import TableConfig from "../config/TableConfig";
import { HelperGetFiles, HelperInsertFiles } from "../helper/HelperFiles";
import cleanObject from "../libs/CleanObject";
import { DeleteFiles } from "../libs/DeleteFiles";
import { GenerateDate, GenerateString } from "../libs/HandleGenerate";
import { HandleVersion } from "../libs/HandleVersion";
import { validateEntity } from "../libs/ValidityEntity";
import CommentsModel from "../models/CommentsModel";
import ContactModel from "../models/ContactModel";
import ps from "../models/PrismaModel";
import { ServiceContact } from "./Contact";
import { ServiceCoordinates } from "./Coordinates";
import { HandleLog } from "./Log";

const model = CommentsModel;
const config = TableConfig["comments"];

export class ServiceComments {
  unique_id = "";
  comment = "";
  reference = "";
  reference_id = "";
  reference_version = 0;
  created_by = "";
  files = [];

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

    const findFiles = await HelperGetFiles("comments", existingData.unique_id);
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
        const findFiles = await HelperGetFiles("comments", item.unique_id);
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
    const generateDate = await GenerateDate();
    const existingData = await this.get();
    const newVersion = await HandleVersion(existingData);
    const { files, ...data } = this;
    let savedFiles = [];
    savedFiles = files;

    try {
      data.version = +newVersion;

      if (!data.unique_id) {
        const uid = await GenerateString();
        data.unique_id = uid;
      }

      if (data.reference) {
        const findCanvassing = await validateEntity(tx, "canvassing", data.reference_id, "rab");
        if (findCanvassing) {
          data.reference_version = data.reference_version ? +data.reference_version : +findCanvassing.version;
        }
      } else {
        throw new Error("reference is required");
      }

      // upsert
      const result = await tx.comments.upsert({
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

      if (!result) throw new Error(`Failed to upsert  ${result}`);

      // handle file
      await HelperInsertFiles(tx, files, result, "comments");

      // insert log
      const dataLog = {
        dataLog: data,
        reference: "comments",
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

      throw new Error(`comments error : Failed to upsert  ${error}`);
    }
  }

  // handle contact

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
