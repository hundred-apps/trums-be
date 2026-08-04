import cleanObject from "../libs/CleanObject";
import { DeleteFiles } from "../libs/DeleteFiles";
import { GenerateDate, GenerateString } from "../libs/HandleGenerate";
import FilesCatalogueModel from "../models/FilesCatalogueModel";
import FilesModel from "../models/FilesModel";
import ps from "../models/PrismaModel";
import { HandleLog } from "./Log";

const model = FilesModel;

export class ServicesFiles {
  unique_id = "";
  reference = "";
  reference_id = "";
  filename = "";
  filename_original = "";
  mime_type = "";
  image_path = "";
  type = "";
  is_deleted = "";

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

  async get() {
    if (!this.unique_id) {
      return false;
    }

    const existingData = await model.findUnique({
      where: { unique_id: this.unique_id },
    });

    return existingData;
  }

  async getAll() {
    const { page, limit, filter } = await this;
    const skip = (page - 1) * limit;

    // Dapatkan total data yang memenuhi filter
    const totalData = await model.count({
      where: filter,
    });

    const get = await model.findMany({
      where: filter,
      skip: parseInt(skip),
      take: parseInt(limit),
    });

    return {
      current_page: parseInt(page),
      total_page: Math.ceil(totalData / limit), // Gunakan total data
      total_data: totalData, // Total data dari query count
      query: get,
    };
  }

  async upsert(tx) {
    const generateDate = await GenerateDate();
    const existingData = await this.get();
    const typeEnum = ["logo", "kop_surat", "stempel", "tanda_tangan", "faktur_pajak"];

    if (this.type && !typeEnum.includes(this.type)) {
      throw new Error("Type wajib dan harus salah satu dari: " + typeEnum.join(", "));
    }

    if (!this.unique_id) {
      const generateId = await GenerateString();
      this.unique_id = generateId;
    }

    if (!existingData) {
      if (!this.reference) throw new Error("reference is required ");
      if (!this.reference_id) throw new Error("reference_id is required ");
    }

    // upsert
    const result = await tx.files.upsert({
      where: {
        unique_id: this.unique_id,
      },
      update: {
        ...this,
      },
      create: {
        ...this,
        created_at: generateDate,
      },
    });

    if (!result) {
      throw new Error(`Failed to upsert  ${result}`);
    }

    // insert log
    const dataLog = {
      dataLog: this,
      reference: "files",
      reference_id: result.unique_id,
      action: existingData ? "update" : "add",
      created_by: this.created_by,
      version: 1,
    };

    const log = await new HandleLog(dataLog);

    const insertLog = await log.create(tx.logs);

    if (!insertLog.success) {
      throw new Error(insertLog.message);
    }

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

    const deleteImage = await DeleteFiles(find.filename);

    return {
      success: true,
      message: "berhasil hapus",
    };
  }

  async deleteFileCatalogue() {
    const find = await FilesCatalogueModel.findUnique({
      where: {
        unique_id: this.unique_id,
      },
    });

    if (!find) {
      return {
        success: false,
        message: "data tidak ditemukan",
      };
    }

    const hapus = await FilesCataloguemodel.delete({
      where: {
        unique_id: this.unique_id,
      },
    });

    const deleteImage = await DeleteFiles(find.filename);

    return {
      success: true,
      message: "berhasil hapus",
    };
  }
}
