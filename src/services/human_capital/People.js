import { ComparePassword, GenerateDate, GenerateMd5, HashPassword } from "../../libs/HandleGenerate";
import { SignJwt } from "../../libs/jwt";
import PeopleModel from "../../models/PeopleModel";

const model = PeopleModel;

export class ServicesPeople {
  // id = undefined;
  unique_code = "";
  name = "";
  email = "";
  phone = "";
  password = "";
  gender = "";
  departement_id = 0;
  postion_id = 0;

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
    const generateDate = await GenerateDate();

    if (this.password) {
      const hash = await HashPassword(this.password);
      this.password = hash;
    }
    const generateId = await GenerateMd5(`${this.unique_code}-${this.name}-${this.email}`);

    const result = await model.upsert({
      where: {
        unique_code: this.unique_code,
      },
      update: {
        ...this,
        updated_at: generateDate,
      },
      create: {
        ...this,
        unique_id: generateId,
        created_at: generateDate,
        updated_at: generateDate,
        join_date: generateDate,
      },
    });

    const token = await SignJwt({
      app: "trums",
      user: result,
    });

    return {
      success: true,
      message: result,
      token: token,
    };
  }

  async save() {
    const result = await model.update({
      where: { unique_code: this.unique_code },
      data: { ...this },
    });

    this.#set(result);
  }

  async login() {
    const existingData = await this.get();

    if (!existingData) {
      return {
        success: false,
        message: "user tidak ditemukan",
      };
    }

    const cekPassword = await ComparePassword(this.password, existingData.password);

    if (!cekPassword) {
      return {
        success: false,
        message: "password salah",
      };
    }

    const token = await SignJwt({
      app: "trums",
      user: existingData,
    });
    return {
      success: true,
      message: "berhasil",
      token: token,
    };
  }

  async detele() {
    const find = await this.get();

    if (!find) {
      return {
        success: false,
        message: "user tidak ditemukan",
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
}
