import cleanObject from "../libs/CleanObject";
import { GenerateDate, GenerateString } from "../libs/HandleGenerate";
import { HandleVersion } from "../libs/HandleVersion";
import PermissionModel from "../models/PermissionModel";
import ps from "../models/PrismaModel";
import { ServiceApprovalPermissionPic } from "./ApprovalPermissionPic";
import { HandleLog } from "./Log";

const model = PermissionModel;

export class ServicePermissions {
  // id = undefined;
  unique_id = "";
  menu_id = "";
  permission_name = "";
  slug = "";
  type = "";
  approval_type = "";
  approval_length = 0;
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

  async upsert(tx) {
    const generateDate = await GenerateDate();
    const existingData = await this.get();
    const newVersion = await HandleVersion(existingData);
    const { approval_permission_pic, ...data } = this;
    data.version = +newVersion;

    if (data.approval_length) data.approval_length = +data.approval_length;

    if (!data.unique_id) {
      const generateId = await GenerateString();
      data.unique_id = generateId;
    }

    if (data.permission_name) {
      const slug = data.permission_name.toLowerCase().replace(/ /g, "-");
      data.slug = slug;

      const FindSameSlug = await tx.permissions.findFirst({
        where: {
          slug: data.slug,
        },
      });

      if (FindSameSlug) data.unique_id = FindSameSlug.unique_id;
    }

    // insert permission
    const result = await tx.permissions.upsert({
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
        unique_id: data.unique_id,
        created_at: generateDate,
        updated_at: generateDate,
      },
    });

    if (!result) {
      throw new Error(`Failed to upsert departements item  ${result}`);
    }

    if (approval_permission_pic && approval_permission_pic.length > 0) {
      for (const e of approval_permission_pic) {
        e.permission_id = await result.unique_id;
        e.created_by = await data.created_by;

        await new ServiceApprovalPermissionPic(e).upsert(tx);
      }
    }

    // insert log
    const dataLog = {
      dataLog: this,
      reference: "permission",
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
