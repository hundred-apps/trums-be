import { GenerateDate, GenerateMd5 } from "../libs/HandleGenerate";
import ContactModel from "../models/ContactModel";
import ps from "../models/PrismaModel";
import { HandleLog } from "./Log";

const model = ContactModel;

export class ServiceContact {
  unique_id = "";
  unique_code = "";
  is_personal = false;
  is_company = false;
  internal_id = 0;
  name = "";
  email = "";
  phone = "";
  tax_id = "";
  website = "";
  title = "";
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
    const existingData = await this.get();

    console.log(this);

    if (!existingData) {
      if (!this.unique_code) {
        const UCode = await GenerateMd5(`${this.name}-${generateDate}`);
        this.unique_code = UCode;
      }
    }

    const upsert = await ps.$transaction(async (tx) => {
      // insert inquiries
      const result = await tx.contacts.upsert({
        where: {
          unique_id: this.unique_id,
        },
        update: {
          ...this,
          updated_at: generateDate,
        },
        create: {
          ...this,
          created_at: generateDate,
          updated_at: generateDate,
        },
      });

      if (!result) {
        throw new Error(`Failed to upsert  ${result}`);
      }

      // insert log
      const dataLog = {
        dataLog: this,
        reference: "contacts",
        reference_id: result.unique_id,
        action: existingData ? "update" : "add",
        created_by: this.created_by,
        version: 0,
      };

      const log = await new HandleLog(dataLog);

      const insertLog = await log.create(tx.logs);

      if (!insertLog.success) {
        throw new Error(insertLog.message);
      }

      return result;
    });

    return {
      success: true,
      message: upsert,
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

  async #newVersion() {
    const existingData = await this.get();

    const newVersion = existingData ? existingData.version + 1 : 1;
    return newVersion;
  }
}
