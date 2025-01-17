import { GenerateDate, GenerateMd5 } from "../libs/HandleGenerate";
import CataloguesModel from "../models/CataloguesModel";
import FileCatalogueModel from "../models/FileCatalogueModel";
import ps from "../models/PrismaModel";
import { HandleLog } from "./Log";

const model = CataloguesModel;
const modelFileCatalogue = CataloguesModel;

export class CatalogueExample {
  // id = undefined;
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
    if (data !== null) {
      this.#set(data);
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
    const whereClause = this.unique_id ? { unique_id: this.unique_id } : { unique_code: this.unique_code };

    const existingData = await model.findUnique({
      where: whereClause,
      include: {
        file_catalogues: true,
      },
    });

    if (!existingData) {
      return false;
    }
    return existingData;
  }

  async getAll() {
    const get = await model.findMany({
      include: {
        file_catalogues: true,
      },
    });

    return get;
  }

  async upsert() {
    const newVersion = await this.#newVersion();
    const cekData = await this.get();
    const generateDate = await GenerateDate();
    const { files, ...dataWithoutFiles } = this;

    console.log(dataWithoutFiles);

    try {
      // Menggunakan prisma.$transaction untuk memastikan atomicity
      const result = await ps.$transaction(async (prisma) => {
        // Upsert catalog ke dalam database
        const upsertResult = await this.#upsertCatalog(dataWithoutFiles, newVersion, generateDate, prisma.catalogues);

        // Jika ada file, proses file catalog
        if (files) {
          const fileCatalog = await this.#handleFileCatalog(files, upsertResult.unique_id, prisma.file_catalogues);

          if (!fileCatalog.success) throw new Error(fileCatalog.message);
        }

        // Buat log untuk operasi upsert
        const log = await this.#handleLog(upsertResult.unique_id, newVersion, cekData, prisma.logs);

        if (!log.success) throw new Error(log.message);

        return upsertResult;
      });

      return { success: true, message: result };
    } catch (error) {
      return { success: false, message: error.message || "failed. Changes have been rolled back." };
    }
  }

  async #upsertCatalog(dataWithoutFiles, newVersion, generateDate, prisma) {
    let unique_id = this.unique_id;

    // Cek apakah katalog sudah ada di database
    const getCatalog = await this.get();

    // Jika katalog belum ada dan unique_id belum di-generate, buat unique_id baru
    if (!getCatalog && !this.unique_id) {
      unique_id = await GenerateMd5(`${this.unique_code}`);
    } else if (getCatalog) {
      unique_id = getCatalog.unique_id;
    }

    // Upsert data katalog ke database
    return await prisma.upsert({
      where: { unique_id },
      update: {
        ...dataWithoutFiles,
        version: newVersion,
        updated_at: generateDate,
      },
      create: {
        ...dataWithoutFiles,
        unique_id,
        version: newVersion,
        created_at: generateDate,
        updated_at: generateDate,
        created_by: this.created_by,
      },
    });
  }

  async #handleFileCatalog(files, catalogueId, prisma) {
    const fileCatalogue = await Promise.all(
      files.map(async (file) => {
        const timestamp = await GenerateDate();
        const generateName = await GenerateMd5(`${file.originalname.split(".")[0]}-${timestamp}`);
        return {
          catalogue_id: catalogueId,
          filename: `${generateName}.${file.originalname.split(".")[1]}`,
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
      where: { unique_code: this.unique_code },
      data: { ...this },
    });

    this.#set(result);
  }

  async detele() {
    const find = await this.get();

    if (!find) {
      return {
        success: false,
        message: "data tidak ditemukan",
      };
    }

    const hapus = await model.delete({
      where: {
        unique_code: this.unique_code,
      },
    });

    return {
      success: true,
      message: "berhasil hapus",
    };
  }

  async #newVersion() {
    const existingData = await this.get();

    const newVersion = existingData ? existingData.version + 1 : 1;
    return newVersion;
  }
}
