import TableConfig from "../config/TableConfig";
import cleanObject from "../libs/CleanObject";
import { GenerateDate, GenerateMd5, GenerateString } from "../libs/HandleGenerate";
import { convertToKeyValueArray } from "../libs/HandleObject";
import LogModel from "../models/LogModel";

const model = LogModel;
const config = TableConfig["logs"];

export class HandleLog {
  dataLog = "";
  reference = "";
  reference_id = "";
  key = "";
  value = "";
  action = "";
  created_by = "";
  version = 0;

  constructor(data) {
    if (data !== null && data !== undefined) {
      const cleanData = cleanObject(data);
      this.#set(cleanData);
    }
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

    const totalData = await model.count({
      where: filter,
    });

    const get = await model.findMany({
      where: filter,
      skip: parseInt(skip),
      take: parseInt(limit),
      // include: config.includes,
    });

    return {
      current_page: parseInt(page),
      total_page: Math.ceil(totalData / limit), // Gunakan total data
      total_data: totalData, // Total data dari query count
      query: get,
    };
  }

  #set(data) {
    Object.keys(this).forEach((key) => {
      if (!(key in data)) {
        delete this[key]; // Hapus properti yang tidak ada di data
      }
    });

    Object.assign(this, data); // Salin properti dari data ke instance
  }

  async create(prisma) {
    try {
      const dataForLog = convertToKeyValueArray(this.dataLog);
      const timestamp = await GenerateDate();

      if (!prisma) prisma = model;

      const allowedKeys = ["unique_id", "created_by", "version"];

      if (
        Array.isArray(dataForLog) &&
        dataForLog.length === 3 &&
        dataForLog.every((item) => allowedKeys.includes(item.key))
      ) {
      } else {
        for (const e of dataForLog) {
          if (this.action === "update") {
            if (e.key === "id" || e.key === "gid" || e.key === "unique_id" || e.key === "created_by") continue;
          } else if (!e.value || !e.key) continue;

          const UniqueString = await GenerateString();

          if (e.value) {
            const generateId = await GenerateMd5(
              `${this.reference}-${this.reference_id}-${e.key.toString()}-${e.value.toString()}-${UniqueString}`,
            );

            console.log({
              unique_id: generateId,
              reference: this.reference,
              reference_id: this.reference_id ? this.reference_id.toString() : this.dataLog.unique_id,
              key: e.key.toString(),
              value: e.value.toString(),
              action: this.action,
              timestamp: timestamp,
              version: this.version ? +this.version : (this.dataLog.version.toString() ?? 1),
              created_at: timestamp,
              updated_at: timestamp,
              created_by: this.created_by,
            });

            const create = await prisma.create({
              data: {
                unique_id: generateId,
                reference: this.reference,
                reference_id: this.reference_id ? this.reference_id.toString() : this.dataLog.unique_id,
                key: e.key.toString(),
                value: e.value.toString(),
                action: this.action,
                timestamp: timestamp,
                version: this.version ? +this.version : (this.dataLog.version ?? 1),
                created_at: timestamp,
                updated_at: timestamp,
                created_by: this.created_by,
              },
            });

            if (!create) throw new Error("log error : ", create);
          }
        }
      }

      return {
        success: true,
        message: "log berhasil dibuat",
      };
    } catch (error) {
      return {
        success: false,
        message: error.message || "An error occurred",
      };
    }
  }

  // untuk API
  async upsert(tx) {
    const generateDate = await GenerateDate();

    if (!this.unique_id) {
      const uid = await GenerateString();
      this.unique_id = uid;
    }

    // upsert
    const result = await tx.logs.upsert({
      where: {
        unique_id: this.unique_id,
      },
      update: {
        ...this,
        updated_at: generateDate,
      },
      create: {
        ...this,
        timestamp: generateDate,
        created_at: generateDate,
        updated_at: generateDate,
      },
    });

    if (!result) throw new Error(`Failed to upsert  ${result}`);

    return {
      success: true,
      message: result,
    };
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
