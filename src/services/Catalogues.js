import TableConfig from "../config/TableConfig";
import { HelperGetFiles } from "../helper/HelperFiles";
import cleanObject from "../libs/CleanObject";
import { DeleteFiles } from "../libs/DeleteFiles";
import { GenerateDate, GenerateString, GenerateUniqueCode } from "../libs/HandleGenerate";
import { HandleVersion } from "../libs/HandleVersion";
import CataloguesModel from "../models/CataloguesModel";
import { ServicesFiles } from "./Files";
import { HandleLog } from "./Log";

const model = CataloguesModel;
const config = TableConfig["catalogues"];

export class CatalogueExample {
  unique_id = "";
  unique_code = "";
  name = "";
  brand_id = "";
  year = "0";
  sn = "0";
  description = "";
  berat = 0;
  length = 0;
  width = 0;
  height = 0;
  volume = "";
  version = 0;
  price = 0;
  files = [];
  is_asset = false;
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

  async get() {
    if (!this.unique_id) {
      return false;
    }

    const existingData = await model.findUnique({
      where: {
        unique_id: this.unique_id,
      },
      include: config.includes,
    });

    if (existingData) {
      const findFiles = await HelperGetFiles("catalogues", existingData.unique_id);
      existingData.files = findFiles;
      return existingData;
    } else {
      return false;
    }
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
      include: config.includes,
    });

    const enrichedData = [];
    for (const item of get) {
      const findFiles = await HelperGetFiles("catalogues", item.unique_id);
      item.files = findFiles;
      enrichedData.push(item);
    }

    return {
      current_page: parseInt(page),
      total_page: Math.ceil(totalData / limit), // Gunakan total data
      total_data: totalData, // Total data dari query count
      query: enrichedData,
    };
  }

  async upsert(prisma) {
    const cekData = await this.get();
    const newVersion = await HandleVersion(cekData);
    const generateDate = await GenerateDate();
    const { files, ...dataWithoutFiles } = this;

    if (!cekData) {
      if (!dataWithoutFiles.name) throw new Error(`catalogue error : name harus di isi`);
    }

    if (!dataWithoutFiles.unique_id) {
      const uid = await GenerateString();
      dataWithoutFiles.unique_id = uid;
    }

    // Mengonversi beberapa field menjadi number jika ada
    if (dataWithoutFiles.price) dataWithoutFiles.price = +dataWithoutFiles.price;
    if (dataWithoutFiles.berat) dataWithoutFiles.berat = +dataWithoutFiles.berat;
    if (dataWithoutFiles.volume) dataWithoutFiles.volume = +dataWithoutFiles.volume;
    if (dataWithoutFiles.length) dataWithoutFiles.length = +dataWithoutFiles.length;
    if (dataWithoutFiles.width) dataWithoutFiles.width = +dataWithoutFiles.width;
    if (dataWithoutFiles.height) dataWithoutFiles.height = +dataWithoutFiles.height;
    if (dataWithoutFiles.is_asset) dataWithoutFiles.is_asset = JSON.parse(dataWithoutFiles.is_asset);

    if (!dataWithoutFiles.unique_code && !cekData.unique_code) {
      const Ucode = await GenerateUniqueCode("CATALOGUE");
      dataWithoutFiles.unique_code = Ucode;
    }

    try {
      const upsertResult = await this.#upsertCatalog(dataWithoutFiles, newVersion, generateDate, prisma.catalogues);

      // Jika ada file, proses file catalog
      if (files?.length >= 1) {
        for (const dataFIles of files) {
          const data = {
            reference: "catalogues",
            reference_id: upsertResult.unique_id,
            filename: dataFIles.filename,
            filename_original: dataFIles.originalname,
            mime_type: dataFIles.mimetype,
            image_path: "/files",
          };

          // simpan path untuk rollback jika error
          // savedFiles.push(data);

          const FilesCreate = await new ServicesFiles(data).upsert(prisma);
          if (!FilesCreate.success) throw new Error(fileCatalog.message);
        }
      }

      // Buat log untuk operasi upsert
      const log = await this.#handleLog(upsertResult.unique_id, newVersion, cekData, prisma.logs);

      if (!log.success) throw new Error(log.message);

      const findFiles = await prisma.files.findMany({ where: { reference_id: upsertResult.unique_id } });
      upsertResult.files = findFiles;

      return { success: true, message: upsertResult };
    } catch (error) {
      if (files) {
        for (const element of files) {
          await DeleteFiles(element.filename);
        }
      }

      return { success: false, message: error.message || "failed. Changes have been rolled back." };
    }
  }

  async #upsertCatalog(dataWithoutFiles, newVersion, generateDate, prisma) {
    // Upsert data katalog ke database
    return await prisma.upsert({
      where: { unique_id: dataWithoutFiles.unique_id },
      update: {
        ...dataWithoutFiles,
        version: newVersion,
        updated_at: generateDate,
      },
      create: {
        ...dataWithoutFiles,
        version: newVersion,
        created_at: generateDate,
        updated_at: generateDate,
        created_by: this.created_by,
      },
      include: {
        files: true,
      },
    });
  }

  async #handleFileCatalog(files, catalogueId, prisma) {
    const fileCatalogue = await Promise.all(
      files.map(async (file) => {
        return {
          reference: "catalogues",
          reference_id: catalogueId,
          filename: file.filename,
          filename_original: file.originalname,
          mime_type: file.mimetype,
          image_path: "/files",
        };
      })
    );

    const FilesCreate = await new ServicesFiles(data).upsert(prisma);

    return FilesCreate ? { success: true, message: "berhasil" } : { success: false, message: create };
  }

  async #handleLog(referenceId, newVersion, cekData, prisma) {
    // Mengubah array files menjadi array objek dengan key 'files'
    this.files = this.files ? this.files.map((e) => ({ files: e.filename })) : [];

    // Menyiapkan data log untuk disimpan
    const dataLog = {
      reference: "catalogue",
      reference_id: referenceId,
      dataLog: this,
      action: cekData ? "update" : "add", // 'update' jika cekData true, 'add' jika false
      version: newVersion,
      created_by: this.created_by,
    };

    // Membuat instance HandleLog dengan data log yang sudah disiapkan
    const Loghandle = new HandleLog(dataLog);

    // Menyimpan data log ke database menggunakan prisma
    return await Loghandle.create(prisma);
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
      include: {
        files: true,
      },
    });

    if (find.files?.length >= 1) {
      for (const e of find.files) {
        const deleteImages = await DeleteFiles(e.filename);
      }
    }

    return {
      success: true,
      message: hapus,
    };
  }
}
