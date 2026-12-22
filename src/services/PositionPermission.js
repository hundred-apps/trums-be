import cleanObject from "../libs/CleanObject";
import { GenerateDate, GenerateString } from "../libs/HandleGenerate";
import { HandleVersion } from "../libs/HandleVersion";
import PermissionModel from "../models/PermissionModel";
import PositionPermissionModel from "../models/PositinPermissionModel";
import { withTransaction } from "../models/PrismaModel";
import { HandleLog } from "./Log";

const model = PositionPermissionModel;

export class ServicePositionPermissions {
  position_id = "";
  permission_id = "";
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

  async getter() {
    const existingData = await model.findUnique({ where: { unique_id: this.unique_id } });
    // this.#set(existingData);

    return existingData;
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
    const get = await model.findMany();

    return get;
  }

  async upsert(transaction) {
    const generateDate = await GenerateDate();
    const existingData = await this.get();
    const newVersion = await HandleVersion(existingData);
    this.version = +newVersion;

    if (!this.unique_id) {
      const generateId = await GenerateString();
      this.unique_id = generateId;
    }

    const upsert = await withTransaction(transaction, async (tx) => {
      // upsert catalog
      const result = await tx.position_permissions.upsert({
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
          permission_id: this.permission_id,
          position_id: this.position_id,
          created_at: generateDate,
          updated_at: generateDate,
          created_by: this.created_by,
        },
      });

      const dataLog = {
        reference: "position_permission",
        reference_id: result.unique_id,
        dataLog: this,
        action: existingData ? "update" : "add",
        created_by: this.created_by,
        version: +newVersion,
      };

      const Loghandle = new HandleLog(dataLog);

      const insertLog = await Loghandle.create(tx.logs);

      if (!insertLog.success) {
        throw new Error(insertLog.message);
      }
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
