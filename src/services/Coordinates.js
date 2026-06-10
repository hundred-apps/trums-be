import cleanObject from "../libs/CleanObject";
import { GenerateString } from "../libs/HandleGenerate";
import { HandleVersion } from "../libs/HandleVersion";
import CoordinatesModel from "../models/CoordinatesModel";
import { HandleLog } from "./Log";

const model = CoordinatesModel;

export class ServiceCoordinates {
  unique_id = "";
  address_id = "";
  lat = "";
  lng = "";
  coordinate = 0;

  constructor(data) {
    if (data !== null && data !== undefined) {
      const cleanData = cleanObject(data);
      this.#set(cleanData);
    }
  }

  #set(data) {
    Object.keys(this).forEach((key) => {
      if (!(key in data)) {
        delete this[key];
      }
    });
    Object.assign(this, data);
  }

  async get() {
    if (!this.unique_id) return false;
    const existingData = await model.findUnique({
      where: { unique_id: this.unique_id },
      include: { address: true },
    });
    // if (existingData) existingData.coordinate = `POINT(${existingData.lng},${existingData.lat})`;

    return !existingData ? false : existingData;
  }

  async getAll() {
    const { page, limit, filter } = await this;
    const skip = (page - 1) * limit;
    const totalData = await model.count({ where: filter });
    const get = await model.findMany({
      where: filter,
      skip: parseInt(skip),
      take: parseInt(limit),
      include: { address: true },
    });
    return {
      currentPage: parseInt(page),
      total_page: Math.ceil(totalData / limit),
      total_data: totalData,
      query: get,
    };
  }

  async upsert(tx) {
    const existingData = await this.get();
    const newVersion = await HandleVersion(existingData);
    this.version = +newVersion;

    if (!existingData) {
      if (!this.address_id) throw new Error(`coordinate error : address id harus di isi`);
      if (!this.lat) throw new Error(`coordinate error : lat harus di isi`);
      if (!this.lng) throw new Error(`coordinate error : lng harus di isi`);
    }

    if (!this.unique_id) {
      const generateId = await GenerateString();
      this.unique_id = generateId;
    }

    const result = await tx.coordinates.upsert({
      where: { unique_id: this.unique_id },
      update: {
        lat: this.lat,
        lng: this.lng,
        updated_at: Math.floor(Date.now() / 1000), // UNIX timestamp
        created_by: undefined,
      },
      create: {
        unique_id: this.unique_id,
        address_id: this.address_id, // required
        lat: this.lat,
        lng: this.lng,
        created_at: Math.floor(Date.now() / 1000),
        updated_at: Math.floor(Date.now() / 1000),
        created_by: this.created_by || null,
      },
    });

    this.lng = parseFloat(this.lng);
    this.lat = parseFloat(this.lat);

    await tx.$executeRaw`
          UPDATE coordinates
          SET coordinate = POINT(${this.lng}, ${this.lat})
          WHERE unique_id = ${this.unique_id}
        `;

    const dataLog = {
      dataLog: this,
      reference: "coordinates",
      reference_id: result.unique_id,
      action: existingData ? "update" : "add",
      created_by: this.created_by,
      version: +newVersion,
    };
    const log = await new HandleLog(dataLog);
    const insertLog = await log.create(tx.logs);
    if (!insertLog.success) throw new Error(insertLog.message);

    return { success: true, message: result };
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
    if (!find) return { success: false, message: "data tidak ditemukan" };
    const hapus = await model.delete({ where: { unique_id: this.unique_id } });
    return { success: true, message: "berhasil hapus" };
  }
}
