import { GenerateDate, GenerateMd5 } from "../../libs/HandleGenerate";
import RecruitmentsModel from "../../models/RecruitmentsModel";

const model = RecruitmentsModel;

export class ServiceRecuirtments {
  unique_id = "";
  unique_code = "";
  application_date = 0;
  fullname = "";
  phone = "";
  email = "";
  resume = "";
  status = "";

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
    const existingData = await model.findUnique({
      where: { unique_id: this.unique_id },
    });

    return existingData;
  }

  async getAll() {
    const get = await model.findMany();

    return get;
  }

  async upsert() {
    const generateDate = await GenerateDate();
    let unique_id;

    if (this.unique_id) {
      unique_id = this.unique_id;
    } else {
      const generateId = await GenerateMd5(`${this.unique_code}`);
      unique_id = generateId;
    }

    const result = await model.upsert({
      where: {
        unique_id: unique_id,
      },
      update: {
        ...this,
        updated_at: generateDate,
      },
      create: {
        ...this,
        unique_id: unique_id,
        created_at: generateDate,
        updated_at: generateDate,
      },
    });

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
        unique_id: this.unique_id,
      },
    });

    return {
      success: true,
      message: "berhasil hapus",
    };
  }
}
