import TableConfig from "../config/TableConfig";
import { HelperDeleteFiles, HelperGetFiles, HelperInsertFiles } from "../helper/HelperFiles";
// import { syncToElastic } from "../helper/SycnElasticSearch";
import cleanObject from "../libs/CleanObject";
import { DeleteFiles } from "../libs/DeleteFiles";
import { GenerateDate, generatePricetagCode, GenerateString, GenerateUniqueCode } from "../libs/HandleGenerate";
import { HandleVersion } from "../libs/HandleVersion";
import CataloguesModel from "../models/CataloguesModel";
import { ServiceBrands } from "./Brands";
import { ServiceCataloguesSubtitution } from "./CataloguesSubtitution";
import { ServicesFiles } from "./Files";
import { HandleLog } from "./Log";
import { ServicesUnits } from "./Units";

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
  type_file = "";
  is_asset = false;
  created_by = "";
  brand_name = "";
  unit_name = "";
  catalogue_substitutions_id = "";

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
    const { files, type_file, catalogue_substitutions_id, ...dataWithoutFiles } = this;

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

    // if (!dataWithoutFiles.unique_code && !cekData.unique_code) {
    //   const Ucode = await generatePricetagCode(prisma.catalogues, `CAT/TMP`);
    //   dataWithoutFiles.unique_code = Ucode;
    // }

    if (!dataWithoutFiles.unique_code && !cekData.unique_code) {
      const Ucode = await GenerateUniqueCode("CAT");
      dataWithoutFiles.unique_code = Ucode;
    }
    try {
      // handle brand
      if (dataWithoutFiles.brand_name) {
        const brand_name = dataWithoutFiles.brand_name.toLowerCase();

        const findBrand = await prisma.brands.findFirst({
          where: {
            name: brand_name,
          },
        });

        if (findBrand) {
          dataWithoutFiles.brand_id = findBrand.unique_id;
        } else {
          const data = {
            name: brand_name,
            created_by: dataWithoutFiles.created_by,
          };
          const upsert = await new ServiceBrands(data).upsert(prisma);
          if (upsert.success) dataWithoutFiles.brand_id = upsert.message.unique_id;
        }
      }

      if (dataWithoutFiles)
        if (dataWithoutFiles.unit_name) {
          // handle unit
          const unit_name = dataWithoutFiles.unit_name;

          const findUnits = await prisma.units.findFirst({
            where: {
              name: unit_name,
            },
          });

          if (findUnits) {
          } else {
            const data = {
              name: unit_name,
              created_by: dataWithoutFiles.created_by,
            };
            const upsert = await new ServicesUnits(data).upsert(prisma);
          }
        }

      delete dataWithoutFiles.brand_name;
      delete dataWithoutFiles.unit_name;

      const upsertResult = await this.#upsertCatalog(dataWithoutFiles, newVersion, generateDate, prisma);

      // substitution handle
      if (catalogue_substitutions_id) {
        const data = {
          substitution_id: catalogue_substitutions_id,
          catalogue_id: upsertResult.unique_id,
        };
        const upsert = await new ServiceCataloguesSubtitution(data).upsert(prisma);
      }

      // handle file
      await HelperInsertFiles(prisma, files, upsertResult, "catalogues", type_file);

      // Buat log untuk operasi upsert
      const log = await this.#handleLog(upsertResult.unique_id, newVersion, cekData, prisma.logs);

      if (!log.success) throw new Error(log.message);

      const findFiles = await HelperGetFiles("catalogues", upsertResult.unique_id, prisma);
      upsertResult.files = findFiles;

      // sync to elastic
      // const sync = await syncToElastic({
      //   tx: prisma,
      //   index: "catalogues",
      //   action: cekData ? "update" : "create",
      //   id: upsertResult.unique_id,
      //   data: {
      //     id: upsertResult.id,
      //     unique_id: upsertResult.unique_id,
      //     unique_code: upsertResult.unique_code ?? null,
      //     name: upsertResult.name ?? null,
      //     brand_name: upsertResult.brand_id ? upsertResult.brand.name : null,
      //     year: upsertResult.year ?? null,
      //     sn: upsertResult.sn ?? null,
      //     description: upsertResult.description ?? null,
      //     berat: upsertResult.berat ?? null,
      //     length: upsertResult.length ?? null,
      //     width: upsertResult.width ?? null,
      //     height: upsertResult.height ?? null,
      //     volume: upsertResult.volume ?? null,
      //     is_asset: upsertResult.is_asset ?? null,
      //     type: upsertResult.type ?? null,
      //     created_by: upsertResult.people.name ?? null,
      //     created_at: upsertResult.created_at ?? null,
      //     updated_at: upsertResult.updated_at ?? null,
      //     files: upsertResult.files.map((file) => ({
      //       filename: file.filename,
      //       filename_original: file.filename_original,
      //       mime_type: file.mime_type,
      //       image_path: file.image_path,
      //     })),
      //   },
      // });

      // if (!sync.success) {
      //   throw new Error("sync error ", sync.data);
      // }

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
    const upsert = await prisma.catalogues.upsert({
      where: { unique_id: dataWithoutFiles.unique_id },
      update: {
        ...dataWithoutFiles,
        version: newVersion,
        updated_at: generateDate,
        created_by: undefined,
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
        brand: true,
        people: {
          select: {
            name: true,
          },
        },
      },
    });

    return upsert;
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

  async delete(tx) {
    const find = await this.get();

    if (!find) {
      throw new Error(`data ${this.unique_id} tidak ditemukan`);
    }

    const hapus = await tx.catalogues.delete({
      where: {
        unique_id: find.unique_id,
      },
      include: {
        files: true,
      },
    });

    const DeleteFiles = await HelperDeleteFiles("catalogues", find.unique_id);

    // insert log
    const dataLog = {
      dataLog: hapus,
      reference: "catalogue",
      action: "delete",
      created_by: this.created_by,
    };

    const log = await new HandleLog(dataLog);
    const insertLog = await log.create(tx.logs);

    if (!insertLog.success) {
      throw new Error(insertLog.message);
    }

    // const deleteSync = await syncToElastic({ tx: tx, index: "catalogues", id: find.unique_id, action: "delete" });

    return {
      success: true,
      message: hapus,
    };
  }
}
