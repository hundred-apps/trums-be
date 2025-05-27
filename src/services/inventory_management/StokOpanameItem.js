import TableConfig from "../../config/TableConfig";
import cleanObject from "../../libs/CleanObject";
import { GenerateString } from "../../libs/HandleGenerate";
import { HandleVersion } from "../../libs/HandleVersion";
import StokOpnameItemModel from "../../models/inventory_management/StokOpanameItemModel";
import ps from "../../models/PrismaModel";
import { HandleLog } from "../Log";

const model = StokOpnameItemModel;
const config = TableConfig["stok_opname_item"];

export class ServiceStokOpnameItem {
  stok_opname_id = 0;
  inventory_id = "";
  stok_in = 0;
  stok_out = 0;
  real_stok = 0;
  sistem_stok = 0;
  difference = 0;
  status = "";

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
      include: config.includes,
    });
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
      include: config.includes,
    });
    return {
      current_page: parseInt(page),
      total_page: Math.ceil(totalData / limit),
      total_data: totalData,
      query: get,
    };
  }

  async upsert(tx) {
    const existingData = await this.get();
    const newVersion = await HandleVersion(existingData);
    this.version = +newVersion;

    if (!this.unique_id) {
      const uid = await GenerateString();
      this.unique_id = uid;
    }

    console.log(this);

    // jika update ada yang not null
    if (existingData) {
      this.stok_opname_id ??= existingData.stok_opname_id;
      this.inventory_id ??= existingData.inventory_id;
      this.real_stok ??= existingData.real_stok;
      this.sistem_stok ??= existingData.sistem_stok;
    } else {
      if (!this.stok_opname_id) throw new Error(`stok opname item error : stok_opname_id harus di isi`);
      if (!this.inventory_id) throw new Error(`stok opname item error : inventory_id harus di isi`);
      if (!this.real_stok) throw new Error(`stok opname item error : real_stok harus di isi`);
      if (!this.sistem_stok) throw new Error(`stok opname item error : sistem_stok harus di isi`);
    }

    const result = await tx.stok_opname_item.upsert({
      where: { unique_id: this.unique_id },
      update: {
        ...this,
        version: +newVersion,
      },
      create: {
        ...this,
        version: +newVersion,
      },
    });

    if (!result) throw new Error(`Failed to upsert result`);
    const dataLog = {
      dataLog: this,
      reference: "stok_opname_item",
      reference_id: result.unique_id,
      action: existingData ? "update" : "add",
      // created_by: this.created_by,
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
