import cleanObject from "../libs/CleanObject";
import { DeleteFiles } from "../libs/DeleteFiles";
import { GenerateDate, GenerateString, GenerateUniqueCode } from "../libs/HandleGenerate";
import { HandleVersion } from "../libs/HandleVersion";
import CataloguesModel from "../models/CataloguesModel";
import { HandleLog } from "./Log";

const model = CataloguesModel;

export class CatalogueExample {
  unique_id = "";
  unique_code = "";
  name = "";
  brand_id = 0;
  year = "0";
  sn = "0";
  description = "";
  berat = 0;
  volume = 0;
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
      include: {
        file_catalogues: true,
        inventories_catalogue: {
          include: {
            location: true,
          },
        },
        inventories_location: {
          include: {
            catalogue: true,
          },
        },
        purchase_order_item: true,
        people: true,
      },
    });

    return !existingData ? false : existingData;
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
      include: {
        file_catalogues: true,
        inventories_catalogue: true,
        inventories_location: true,
        purchase_order_item: true,
        people: true,
      },
    });

    return {
      current_page: parseInt(page),
      total_page: Math.ceil(totalData / limit), // Gunakan total data
      total_data: totalData, // Total data dari query count
      query: get,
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
    if (dataWithoutFiles.brand_id) dataWithoutFiles.brand_id = +dataWithoutFiles.brand_id;
    else delete dataWithoutFiles.brand_id;

    if (dataWithoutFiles.volume) dataWithoutFiles.volume = +dataWithoutFiles.volume;
    else delete dataWithoutFiles.volume;

    if (dataWithoutFiles.berat) dataWithoutFiles.berat = +dataWithoutFiles.berat;
    else delete dataWithoutFiles.berat;

    if (dataWithoutFiles.is_asset) dataWithoutFiles.is_asset = JSON.parse(dataWithoutFiles.is_asset);
    else delete dataWithoutFiles.is_asset;

    if (!dataWithoutFiles.unique_code && !cekData.unique_code) {
      const Ucode = await GenerateUniqueCode("CATALOGUE");
      dataWithoutFiles.unique_code = Ucode;
    }

    try {
      const upsertResult = await this.#upsertCatalog(dataWithoutFiles, newVersion, generateDate, prisma.catalogues);

      // Jika ada file, proses file catalog
      if (files) {
        const fileCatalog = await this.#handleFileCatalog(files, upsertResult.unique_id, prisma.file_catalogues);

        if (!fileCatalog.success) throw new Error(fileCatalog.message);
      }

      // Buat log untuk operasi upsert
      const log = await this.#handleLog(upsertResult.unique_id, newVersion, cekData, prisma.logs);

      if (!log.success) throw new Error(log.message);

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
        file_catalogues: true,
      },
    });
  }

  async #handleFileCatalog(files, catalogueId, prisma) {
    const fileCatalogue = await Promise.all(
      files.map(async (file) => {
        const timestamp = await GenerateDate();

        return {
          unique_id: file.filename.split(".")[0],
          catalogue_id: catalogueId,
          filename: file.filename,
          mime_type: file.mimetype,
          image_path: "files",
          created_at: timestamp,
        };
      })
    );

    const create = await prisma.createMany({ data: fileCatalogue });

    return create ? { success: true, message: "berhasil" } : { success: false, message: create };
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
        file_catalogues: true,
      },
    });

    if (find.file_catalogues?.length >= 1) {
      for (const e of find.file_catalogues) {
        const deleteImages = await DeleteFiles(e.filename);
      }
    }

    return {
      success: true,
      message: hapus,
    };
  }
}
