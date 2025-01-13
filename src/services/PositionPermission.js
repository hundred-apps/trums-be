import { GenerateDate } from "../libs/HandleGenerate";
import PermissionModel from "../models/PermissionModel";
import PositionPermissionModel from "../models/PositinPermissionModel";

const model = PositionPermissionModel;

export class ServicePositionPermissions {
  position_id = 0;
  permission_id = 0;

  constructor(data) {
    if (data !== null) {
      this.#set(data);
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
    const existingData = await model.findUnique({
      where: { unique_id: this.unique_id },
    });

    return existingData;
  }

  async getAll() {
    const get = await model.findMany();

    return get;
  }

  async upsert() {
    const generateDate = await GenerateDate();

    // upsert catalog
    const result = await model.upsert({
      where: {
        unique_id: this.unique_id,
      },
      update: {
        ...this,
        unique_id: this.unique_id,
        updated_at: generateDate,
      },
      create: {
        ...this,
        unique_id: this.unique_id,
        created_at: generateDate,
        updated_at: generateDate,
        created_by: 2,
      },
    });

    // const dataLog = {
    //   reference: "catalogue",
    //   reference_id: result.id,
    //   dataLog: this,
    //   action: cekData ? "update" : "add",
    //   version: newVersion,
    //   user_id: 1,
    // };

    // const Loghandle = new HandleLog(dataLog);

    // const insertLog = await Loghandle.create();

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

  async detele() {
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

  async #newVersion() {
    const existingData = await this.get();

    const newVersion = existingData ? existingData.version + 1 : 1;
    return newVersion;
  }
}
