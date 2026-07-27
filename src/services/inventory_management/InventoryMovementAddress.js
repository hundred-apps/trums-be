import TableConfig from "../../config/TableConfig";
import { HelperDelete } from "../../helper/HelperDelete";
import cleanObject from "../../libs/CleanObject";
import { GenerateDate, GenerateString } from "../../libs/HandleGenerate";
import { HandleVersion } from "../../libs/HandleVersion";
import { validateEntity } from "../../libs/ValidityEntity";
import InventoryMovementAddressModel from "../../models/inventory_management/InventoryMovementAddressModel";
import { HandleLog } from "../Log";

const model = InventoryMovementAddressModel;
const config = TableConfig["inventory_movement_address"];

export class ServiceInventoryMovementAddress {
  unique_id = "";
  inventory_movement_id = "";
  inventory_movement_version = 1;
  address_id = "";
  address_version = 1;
  version = "";
  is_deleted = false;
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
    const { created_by, ...data } = this;

    data.version = +newVersion;

    if (!data.unique_id) {
      const uid = await GenerateString();
      data.unique_id = uid;

      if (!data.inventory_movement_id) throw new Error("inventory_movement_id is required");
      if (!data.address_id) throw new Error("address_id is required");
    }

    if (data.inventory_movement_version) data.inventory_movement_version = +data.inventory_movement_version;
    if (data.pic_version) data.pic_version = +data.pic_version;

    if (data.is_deleted) data.is_deleted = JSON.parse(data.is_deleted);
    if (data.is_deleted && existingData) {
      const hapusData = { unique_id: existingData.unique_id, created_by: data.created_by };
      const hapus = await HelperDelete(tx, "inventory_movement_address", hapusData, true);

      if (hapus.success) {
        return {
          success: true,
          message: hapus.message,
        };
      } else {
        throw new Error(`error delete item : ${hapus.message}`);
      }
    }

    if (data.address_id) {
      const findAddress = await validateEntity(tx, "address", data.address_id, "address");
      if (findAddress) data.address_version = data.address_version ? +data.address_version : +findAddress.version;
    }

    if (data.inventory_movement_id) {
      const findInvenMove = await validateEntity(
        tx,
        "inventory_movement",
        data.inventory_movement_id,
        "inventory movement",
      );
      if (findInvenMove)
        data.inventory_movement_version = data.inventory_movement_version
          ? +data.inventory_movement_version
          : +findInvenMove.version;
    }

    const result = await tx.inventory_movement_address.upsert({
      where: { unique_id: data.unique_id },
      update: {
        ...data,
        version: +newVersion,
      },
      create: {
        ...data,
        version: +newVersion,
      },
    });

    if (!result) throw new Error(`Failed to upsert result`);
    const dataLog = {
      dataLog: data,
      reference: "inventory_movement_address",
      reference_id: result.unique_id,
      action: existingData ? "update" : "add",
      created_by: undefined,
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
