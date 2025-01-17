import { GenerateDate, GenerateMd5 } from "../libs/HandleGenerate";
import UserPermissionModel from "../models/UserPermissionModel";

const model = UserPermissionModel;

export class ServiceUserPermissions {
  unique_code = "";
  people_id = "";
  permissions = [];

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

    var data = [];
    for (const element of this.permissions) {
      const ucode = await GenerateMd5(`${element}-${this.people_id}`);

      let obj = {
        unique_code: ucode,
        people_id: this.people_id,
        permission_id: element,
      };

      data.push(obj);
    }

    const result = await model.createMany({
      data: data,
      skipDuplicates: true, // Optional: Skips records with duplicate unique keys
    });

    // upsert catalog
    // const result = await model.upsert({
    //   where: {
    //     unique_code: this.unique_code,
    //   },
    //   update: {
    //     ...this,
    //   },
    //   create: {
    //     ...this,
    //     unique_code: this.unique_code,
    //   },
    // });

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
      where: { unique_code: this.unique_code },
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
        unique_code: this.unique_code,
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
