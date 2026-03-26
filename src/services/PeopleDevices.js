import cleanObject from "../libs/CleanObject";
import { GenerateDate, GenerateString } from "../libs/HandleGenerate";
import { HandleVersion } from "../libs/HandleVersion";
import { validateEntity } from "../libs/ValidityEntity";
import LogModel from "../models/LogModel";
import PeopleDevicesModel from "../models/PeopleDevicesModel";
import { HandleLog } from "./Log";

const model = PeopleDevicesModel;

export class ServicesPeopleDevices {
  unique_id = "";
  people_id = "";
  is_active = false;
  platform = "";
  version = "";
  identifier = "";
  device_name = "";
  fcm_token = "";
  access_token = "";
  last_active = 0;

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
    if (!this.unique_id && !this.identifier) return false;
    let where = {};
    if (this.identifier) {
      where.identifier = this.identifier;
    }

    if (!this.identifier && this.unique_id) {
      where.unique_id = this.unique_id;
    }

    const find = model.findUnique({
      where,
    });

    if (!find) {
      return false;
    } else {
      return find;
    }

    // return (
    //   (this.identifier && (await model.findUnique({ where: { identifier: this.identifier } }))) ||
    //   (await model.findUnique({ where: { unique_id: this.unique_id } })) ||
    //   false
    // );
  }

  async getAll() {
    const get = await model.findMany();

    return get;
  }

  async upsert(tx) {
    const generateDate = await GenerateDate();
    const existingData = await this.get();
    const newVersion = await HandleVersion(existingData);

    if (!existingData) {
      if (!this.identifier) throw new Error("people devices error : identifier is required");
      if (!this.unique_id) {
        const generateId = await GenerateString();
        this.unique_id = generateId;
      }
    }

    if (!this.unique_id && existingData) this.unique_id = existingData.unique_id;

    if (this.last_active) this.last_active = +this.last_active;
    if (this.is_active) this.is_active = JSON.parse(this.is_active);

    if (this.people_id) {
      const findPeople = await validateEntity(tx, "people", this.people_id, "people");
    }

    let where = {};
    if (this.identifier) {
      where.identifier = this.identifier;
    }

    if (!this.identifier && this.unique_id) {
      where.unique_id = this.unique_id;
    }

    // upsert
    const result = await tx.people_devices.upsert({
      where,
      update: {
        ...this,
        updated_at: generateDate,
        last_active: generateDate,
      },
      create: {
        ...this,
        last_active: generateDate,
        created_at: generateDate,
        updated_at: generateDate,
      },
    });

    // throw new Error("people devices : stop");

    const dataLog = {
      reference: "people_devices",
      reference_id: result.unique_id,
      dataLog: this,
      action: existingData ? "update" : "add",
      created_by: this.created_by,
      version: 1,
    };

    const Loghandle = new HandleLog(dataLog);

    const insertLog = await Loghandle.create(tx.logs);

    if (!insertLog.success) {
      throw new Error(insertLog.message);
    }
    // });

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
