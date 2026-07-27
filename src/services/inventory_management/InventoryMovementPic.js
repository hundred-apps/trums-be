import TableConfig from "../../config/TableConfig";
import { HelperDelete } from "../../helper/HelperDelete";
import cleanObject from "../../libs/CleanObject";
import { GenerateDate, GenerateString } from "../../libs/HandleGenerate";
import { HandleVersion } from "../../libs/HandleVersion";
import { validateEntity } from "../../libs/ValidityEntity";
import InventoryMovementPicModel from "../../models/inventory_management/InventoryMovementPic";
import { HandleLog } from "../Log";

const model = InventoryMovementPicModel;
const config = TableConfig["inventory_movement_pic"];

export class ServiceInventoryMovementPic {
  unique_id = "";
  inventory_movement_id = "";
  inventory_movement_version = 1;
  pic_id = "";
  pic_version = 1;
  version = "";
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
    const generateDate = await GenerateDate();
    const existingData = await this.get();
    const newVersion = await HandleVersion(existingData);
    this.version = +newVersion;

    if (!this.unique_id) {
      const uid = await GenerateString();
      this.unique_id = uid;

      if (!this.inventory_movement_id) throw new Error("inventory_movement_id is required");
      if (!this.pic_id) throw new Error("pic_id is required");
    }

    if (this.inventory_movement_version) this.inventory_movement_version = +this.inventory_movement_version;
    if (this.pic_version) this.pic_version = +this.pic_version;

    // if (data.is_deleted) data.is_deleted = JSON.parse(data.is_deleted);
    // if (data.is_deleted && existingData) {
    //   const hapusData = { unique_id: existingData.unique_id, created_by: data.created_by };
    //   const hapus = await HelperDelete(tx, "inventory_movement_pic", hapusData, true);

    //   if (hapus.success) {
    //     return {
    //       success: true,
    //       message: hapus.message,
    //     };
    //   } else {
    //     throw new Error(`error delete item : ${hapus.message}`);
    //   }
    // }

    if (this.pic_id) {
      const findPic = await validateEntity(tx, "contacts", this.pic_id, "pic");
      if (findPic) this.pic_version = this.pic_version ? +this.pic_version : +findPic.version;
    }

    if (this.inventory_movement_id) {
      const findInvenMove = await validateEntity(
        tx,
        "inventory_movement",
        this.inventory_movement_id,
        "inventory movement",
      );
      if (findInvenMove)
        this.inventory_movement_version = this.inventory_movement_version
          ? +this.inventory_movement_version
          : +findInvenMove.version;
    }

    console.log(this);

    const result = await tx.inventory_movement_pic.upsert({
      where: { unique_id: this.unique_id },
      update: {
        ...this,
        version: +newVersion,
        updated_at: generateDate,
        created_by: undefined,
      },
      create: {
        ...this,
        version: +newVersion,
        created_at: generateDate,
        updated_at: generateDate,
      },
    });

    if (!result) throw new Error(`Failed to upsert result`);
    const dataLog = {
      dataLog: this,
      reference: "inventory_movement_pic",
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
