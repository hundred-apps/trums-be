import cleanObject from "../libs/CleanObject";
import { GenerateDate, GenerateMd5 } from "../libs/HandleGenerate";
import ps from "../models/PrismaModel";
import UserPermissionModel from "../models/UserPermissionModel";
import { HandleLog } from "./Log";

const model = UserPermissionModel;

export class ServiceUserPermissions {
  people_id = "";
  permissions = [];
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
    const existingData = await model.findUnique({ where: { unique_code: this.unique_code } });
    // this.#set(existingData);

    return existingData;
  }

  async get() {
    const existingData = await model.findUnique({
      where: { unique_code: this.unique_code },
    });

    return existingData;
  }

  async getAll() {
    const get = await model.findMany();

    return get;
  }

  async upsert() {
    const generateDate = await GenerateDate();

    const transaction = await ps.$transaction(async (tx) => {
      const cekData = await tx.user_permissions.findFirst({
        where: {
          people_id: this.people_id,
        },
      });

      // cek jika ada sebelumnya hapus semua
      if (cekData) {
        const deleteUserPermissionBefore = await tx.user_permissions.deleteMany({
          where: {
            people_id: this.people_id,
          },
        });
      }

      for (const element of this.permissions) {
        const ucode = await GenerateMd5(`${this.people_id}-${element}`);

        let obj = {
          unique_code: ucode,
          people_id: this.people_id,
          permission_id: element,
        };

        const result = await tx.user_permissions.create({
          data: obj,
        });

        if (!result) {
          throw new Error(`Failed to upsert  ${result}`);
        }

        const dataLog = {
          reference: "user_permission",
          reference_id: result.unique_code,
          dataLog: obj,
          action: "add",
          version: 1,
          created_by: this.created_by,
        };

        const Loghandle = new HandleLog(dataLog);

        const insertLog = await Loghandle.create(tx.logs);

        if (!insertLog) {
          throw new Error(`Failed to logs  ${insertLog}`);
        }
      }
    });

    return {
      success: true,
      message: transaction,
    };
  }

  async save() {
    const result = await model.update({
      where: { unique_code: this.unique_code },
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
        unique_code: this.unique_code,
      },
    });

    return {
      success: true,
      message: "berhasil hapus",
    };
  }
}
