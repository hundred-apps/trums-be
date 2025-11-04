import cleanObject from "../libs/CleanObject";
import { GenerateDate, GenerateMd5 } from "../libs/HandleGenerate";
import { validateEntity } from "../libs/ValidityEntity";
import ps from "../models/PrismaModel";
import UserPermissionModel from "../models/UserPermissionModel";
import { ServiceApprovalPermissionPic } from "./ApprovalPermissionPic";
import { HandleLog } from "./Log";

const model = UserPermissionModel;

export class ServiceUserPermissions {
  people_id = "";
  permissions = [];
  created_by = "";
  approval_permission_pic = [];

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

  async upsert(tx) {
    const generateDate = await GenerateDate();
    const { approval_permission_pic, ...data } = this;

    // const transaction = await ps.$transaction(async (tx) => {
    const cekData = await tx.user_permissions.findFirst({
      where: {
        people_id: data.people_id,
      },
    });

    // cek jika ada sebelumnya hapus semua
    if (cekData) {
      const deleteUserPermissionBefore = await tx.user_permissions.deleteMany({
        where: {
          people_id: data.people_id,
        },
      });
    }

    const DataResult = [];

    if (data.permissions && data.permissions.length > 0) {
      for (const element of data.permissions) {
        const ucode = await GenerateMd5(`${data.people_id}-${element}`);

        let obj = {
          unique_code: ucode,
          people_id: data.people_id,
          permission_id: element,
        };

        const findPermission = await validateEntity(tx, "permissions", element, "user permission error : permission");

        const result = await tx.user_permissions.upsert({
          where: {
            unique_code: ucode,
          },
          create: obj,
          update: obj,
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
          created_by: data.created_by,
        };

        const Loghandle = new HandleLog(dataLog);

        const insertLog = await Loghandle.create(tx.logs);

        if (!insertLog) {
          throw new Error(`Failed to logs  ${insertLog}`);
        }

        DataResult.push(result);
      }
    }

    if (approval_permission_pic && approval_permission_pic.length > 0) {
      for (const e of approval_permission_pic) {
        e.created_by = await data.created_by;

        await new ServiceApprovalPermissionPic(e).upsert(tx);
      }
    }
    // });

    return {
      success: true,
      message: DataResult,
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
