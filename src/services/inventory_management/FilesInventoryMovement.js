import cleanObject from "../../libs/CleanObject";
import { DeleteFiles } from "../../libs/DeleteFiles";
import { GenerateString } from "../../libs/HandleGenerate";
import FilesInventoryMovement from "../../models/inventory_management/FilesInventoryMovementModel";
import { HandleLog } from "../Log";

const model = FilesInventoryMovement;

export class ServicesFilesInventoryMovement {
  unique_id = "";
  inventory_movement_id = "";
  filename = "";
  filename_original = "";
  mime_type = "";
  image_path = "";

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

    if (!this.unique_id) {
      const generateId = await GenerateString();
      this.unique_id = generateId;
    }

    // const upsert = await ps.$transaction(async (tx) => {
    const result = await tx.files_inventory_movement.upsert({
      where: { unique_id: this.unique_id },
      update: { ...this },
      create: { ...this },
    });
    if (!result) throw new Error(`Failed to upsert result`);
    const dataLog = {
      dataLog: this,
      reference: "files_inventory_movement",
      reference_id: result.unique_id,
      action: existingData ? "update" : "add",
      created_by: this.created_by,
      version: 1,
    };
    const log = await new HandleLog(dataLog);
    const insertLog = await log.create(tx.logs);
    if (!insertLog.success) throw new Error(insertLog.message);
    // });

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

    const deleteFiles = await DeleteFiles(find.filename);
    return { success: true, message: "berhasil hapus" };
  }
}
