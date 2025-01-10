import CataloguesModel from "../models/CataloguesModel";
import { HandleLog } from "./Log";

const model = CataloguesModel;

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
    const existingData = await model.findUnique({ where: { unique_code: this.unique_code } });

    return existingData;
  }

  async getAll() {
    const get = await model.findMany();

    return get;
  }

  async upsert() {
    const newVersion = await this.#newVersion();
    const cekData = await this.get();

    const result = await model.upsert({
      where: {
        unique_code: this.unique_code,
      },
      update: { ...this, version: newVersion },
      create: { ...this, version: newVersion },
    });

    const dataLog = {
      reference: "catalogue",
      reference_id: result.id,
      dataLog: this,
      action: cekData ? "update" : "add",
      version: newVersion,
      user_id: 1,
    };

    const Loghandle = new HandleLog(dataLog);

    await Loghandle.create();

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

  async #newVersion() {
    const existingData = await this.get();

    const newVersion = existingData ? existingData.version + 1 : 1;
    return newVersion;
  }
}
