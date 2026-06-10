import TableConfig from "../config/TableConfig";
import cleanObject from "../libs/CleanObject";
import { GenerateDate, GenerateMd5 } from "../libs/HandleGenerate";
import { HandleVersion } from "../libs/HandleVersion";
import { validateEntity } from "../libs/ValidityEntity";
import MenuModel from "../models/MenuModel";
import { HandleLog } from "./Log";
import { ServicePermissions } from "./Permission";

const model = MenuModel;
const config = TableConfig["menus"];

export class ServicesMenu {
  unique_id = "";
  name = "";
  parent_id = "";
  parent_name = "";
  route = "";
  icon = "";
  order = 0;
  created_by = "";
  permission = [];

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
    const existingData = await model.findUnique({ where: { unique_id: this.unique_id }, include: config.includes });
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
    const existingData = await model.findUnique({
      where: { unique_id: this.unique_id },
      include: config.includes,
    });

    if (!existingData) {
      return false;
    }

    return existingData;
  }

  async getAll() {
    const get = await model.findMany({
      include: config.includes,
    });

    return get;
  }

  async upsert(tx) {
    const cekData = await this.get();
    const newVersion = await HandleVersion(cekData);
    const { permission, ...data } = await this;

    if (data.order) data.order = +data.order;

    data.version = +newVersion;
    const generateDate = await GenerateDate();

    const date = await GenerateDate();

    if (!data.unique_id) {
      const generateId = await GenerateMd5(`${data.name}-${date}`);
      data.unique_id = generateId;
    }

    if (data.parent_id && !cekData) {
      const findParent = await validateEntity(tx, "menus", data.parent_id, "menu error: parent");
    }

    // Upsert data
    const result = await tx.menus.upsert({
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

    if (!result) throw new Error(`menu error upsert: ${result}`);

    if (permission && permission.length > 0) {
      for (const perm of permission) {
        perm.menu_id = result.unique_id;
        perm.created_by = data.created_by;

        await new ServicePermissions(perm).upsert(tx);
      }
    }

    // Prepare data for logging
    const dataLog = {
      reference: "menu",
      reference_id: result.id,
      dataLog: data,
      action: cekData ? "update" : "add",
      version: newVersion,
      created_by: data.created_by,
    };

    const Loghandle = new HandleLog(dataLog);

    // Insert log
    await Loghandle.create(tx.logs);

    const find = await tx.menus.findUnique({ where: { unique_id: result.unique_id }, include: config.includes });

    return {
      success: true,
      message: find,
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
