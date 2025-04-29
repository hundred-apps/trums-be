import cleanObject from "../libs/CleanObject";
import { GenerateDate, GenerateMd5 } from "../libs/HandleGenerate";
import { HandleVersion } from "../libs/HandleVersion";
import MenuModel from "../models/MenuModel";
import ps from "../models/PrismaModel";
import { HandleLog } from "./Log";

const model = MenuModel;

export class ServicesMenu {
  unique_id = "";
  name = "";
  parent_id = 0;
  route = "";
  icon = "";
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

    if (!existingData) {
      return false;
    }

    return existingData;
  }

  async get() {
    if (!this.unique_id) {
      return false;
    }
    const existingData = await model.findUnique({ where: { unique_id: this.unique_id } });

    if (!existingData) {
      return false;
    }

    return existingData;
  }

  async getAll() {
    const get = await model.findMany({ include: { permissions: true, parent: true } });

    return get;
  }

  async upsert() {
    const cekData = await this.get();
    const newVersion = await HandleVersion(cekData);
    this.version = +newVersion;
    const generateDate = await GenerateDate();

    const date = await GenerateDate();

    if (!this.unique_id) {
      const generateId = await GenerateMd5(`${this.name}-${date}`);
      this.unique_id = generateId;
    }

    const result = await ps.$transaction(async (prisma) => {
      // Upsert data
      const result = await prisma.menus.upsert({
        where: {
          unique_id: this.unique_id,
        },
        update: {
          ...this,
          updated_at: generateDate,
        },
        create: {
          ...this,
          unique_id: this.unique_id,
          created_at: generateDate,
          updated_at: generateDate,
          created_by: this.created_by,
        },
      });

      // Prepare data for logging
      const dataLog = {
        reference: "menu",
        reference_id: result.id,
        dataLog: this,
        action: cekData ? "update" : "add",
        version: newVersion,
        created_by: this.created_by,
      };

      const Loghandle = new HandleLog(dataLog);

      // Insert log
      await Loghandle.create(prisma.logs);

      return result;
    });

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
        unique_id: find.unique_id,
      },
    });

    return {
      success: true,
      message: "berhasil hapus",
    };
  }
}
