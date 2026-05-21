import TableConfig from "../../config/TableConfig";
import { HelperDelete } from "../../helper/HelperDelete";
import cleanObject from "../../libs/CleanObject";
import { GenerateString } from "../../libs/HandleGenerate";
import { HandleVersion } from "../../libs/HandleVersion";
import StokOpnameItemModel from "../../models/inventory_management/StokOpanameItemModel";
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
  is_deleted = false;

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
    if (data.is_deleted) data.is_deleted = JSON.parse(data.is_deleted);
    if (JSON.parse(data.is_deleted) && existingData) {
      const hapusData = { unique_id: existingData.unique_id, created_by: data.created_by };
      const hapus = await HelperDelete(tx, "stok_opname_item", hapusData, true);

      if (hapus.success) {
        return {
          success: true,
          message: hapus.message,
        };
      } else {
        throw new Error(`error delete item : ${hapus.message}`);
      }
    }

    const requiredFields = ["stok_opname_id", "inventory_id", "real_stok", "sistem_stok"];
    for (const field of requiredFields) {
      if (!existingData) {
        // Jika field tidak ada (undefined/null) atau string kosong ("") → lempar error
        if (this[field] === undefined || this[field] === null || this[field] === "") {
          throw new Error(`stok opname item error : ${field} is required`);
        }
      }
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
