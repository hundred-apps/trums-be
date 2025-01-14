import { GenerateDate, GenerateMd5 } from "../libs/HandleGenerate";
import CataloguesModel from "../models/CataloguesModel";
import FileCatalogueModel from "../models/FileCatalogueModel";
import { HandleLog } from "./Log";

const model = CataloguesModel;
const modelFileCatalogue = CataloguesModel;

export class CatalogueExample {
  // id = undefined;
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

  async getter() {
    const existingData = await model.findUnique({ where: { unique_code: this.unique_code } });
    // this.#set(existingData);

    return existingData;
  }

  async get() {
    const existingData = await model.findUnique({
      where: { unique_code: this.unique_code },
      include: {
        file_catalogues: true,
      },
    });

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
    const generateId = await GenerateMd5(`${this.unique_code}-${this.name}-${generateDate}`);
    const { files, ...dataWithoutFiles } = this;
    var fileCatalogue = [];

    // upsert catalog
    const result = await model.upsert({
      where: {
        unique_code: this.unique_code,
      },
      update: {
        ...dataWithoutFiles,
        unique_id: generateId,
        version: newVersion,
        updated_at: generateDate,
      },
      create: {
        ...dataWithoutFiles,
        unique_id: generateId,
        version: newVersion,
        created_at: generateDate,
        updated_at: generateDate,
        created_by: 2,
      },
    });

    if (files) {
      for (const e of files) {
        const timestamp = await GenerateDate();
        const generateName = await GenerateMd5(`${e.originalname.split(".")[0]}-${timestamp}`);
        const data = {
          catalogue_id: result.unique_id,
          filename: `${generateName}.${e.originalname.split(".")[1]}`,
          mime_type: e.mimetype,
          image_path: "files",
          created_at: timestamp,
        };

        fileCatalogue.push(data);
      }

      const insertFileCatalogue = await FileCatalogueModel.createMany({
        data: fileCatalogue,
      });
    }

    const dataLog = {
      reference: "catalogue",
      reference_id: result.id,
      dataLog: this,
      action: cekData ? "update" : "add",
      version: newVersion,
      user_id: 1,
    };

    const Loghandle = new HandleLog(dataLog);

    const insertLog = await Loghandle.create();

    return {
      success: true,
      message: result,
    };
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
