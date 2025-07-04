import { DeleteFiles } from "../../libs/DeleteFiles";
import { GenerateDate, GenerateString } from "../../libs/HandleGenerate";
import { HandleVersion } from "../../libs/HandleVersion";
import FilesInventoryModel from "../../models/inventory_management/FilesInventoryModel";

const model = FilesInventoryModel;

export class FilesInventory {
  unique_id = "";
  inventory_id = "";
  filename = "";
  filename_original = "";
  mime_type = "";
  image_path = "";

  constructor(data) {
    if (data !== null && data !== undefined) {
      this.#set(data);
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
      include: {
        inventories: true,
      },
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
      include: {
        inventories: true,
      },
    });
    return {
      currentPage: parseInt(page),
      total_page: Math.ceil(totalData / limit),
      total_data: totalData,
      query: get,
    };
  }

  async upsert(ps) {
    if (!this.inventory_id) {
      await DeleteFiles(this.filename);
      throw new Error("inventory_id is required");
    }

    const generateDate = await GenerateDate();

    if (!this.unique_id) {
      const generateId = await GenerateString();
      this.unique_id = generateId;
    }

    const upsert = await ps.$transaction(async (tx) => {
      const findInventories = await tx.inventories.findUnique({
        where: {
          unique_id: this.inventory_id,
        },
      });

      if (!findInventories) {
        await DeleteFiles(this.filename);
        throw new Error("inventories not found");
      }

      const result = await tx.file_inventories.upsert({
        where: { unique_id: this.unique_id },
        update: { ...this },
        create: { ...this, created_at: generateDate },
      });
      if (!result) throw new Error(`Failed to upsert result`);

      return result;
    });
    return { success: true, message: upsert };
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
    await DeleteFiles(find.filename);

    return { success: true, message: "berhasil hapus" };
  }
}
