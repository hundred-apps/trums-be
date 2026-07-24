import { GenerateDate, GenerateString, GenerateUniqueCode } from "../libs/HandleGenerate";
import { HandleLog } from "./Log";
import ps from "../models/PrismaModel";
import PaymentTermsModel from "../models/PaymentTerms";
import { HandleVersion } from "../libs/HandleVersion";
import cleanObject from "../libs/CleanObject";
import { ValidateEnum } from "../libs/ValidateEnum";
import { HelperRefPaymentTerms } from "../helper/HelperPaymentTerms";
import { HelperDelete } from "../helper/HelperDelete";

const model = PaymentTermsModel;

export class ServicePaymentTerms {
  unique_id = "";
  unique_code = "";
  reference = "";
  reference_id = "";
  name = "";
  value = 0;
  unit = "";
  term_of_payment = "";
  duration = 0;
  order = 0;
  created_by = "";
  is_deleted = false;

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
      include: {
        people: true,
      },
    });

    if (existingData) await HelperRefPaymentTerms(existingData);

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
      include: {
        people: true,
      },
    });

    for (const element of get) {
      await HelperRefPaymentTerms(element);
    }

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
    const newVersion = await HandleVersion(existingData);
    this.version = +newVersion;

    if (this.is_deleted) this.is_deleted = JSON.parse(this.is_deleted);

    if (this.is_deleted && existingData) {
      const hapusData = { unique_id: existingData.unique_id, created_by: this.created_by };
      const hapus = await HelperDelete(tx, "payment_terms", hapusData, true);

      if (hapus.success) {
        return {
          success: true,
          message: hapus.message,
        };
      } else {
        throw new Error(`error delete item : ${hapus.message}`);
      }
    }

    if (this.value) this.value = +this.value;
    if (this.duration) this.duration = +this.duration;
    if (this.order) this.order = +this.order;

    if (!this.unique_id) {
      const generateId = await GenerateString();
      this.unique_id = generateId;
    }

    if (!this.unique_code && !existingData?.unique_code) {
      const Ucode = await GenerateUniqueCode("PAYMENT_TERMS");
      this.unique_code = Ucode;
    }

    if (this.reference) {
      const refValidate = ValidateEnum(this.reference, ["rab", "po", "offer"], "reference");
    }

    if (this.term_of_payment) {
      const termValidate = ValidateEnum(this.term_of_payment, ["cod", "cbd", "tempo"], "term_of_payment");
    }

    if (this.unit) {
      const unitValidate = ValidateEnum(this.unit, ["percentage", "nominal"], "unit");
    }

    if (this.reference && !this.reference_id) {
      throw new Error("reference_id is required when reference is provided");
    }

    // upsert
    const result = await tx.payment_terms.upsert({
      where: {
        unique_id: this.unique_id,
      },
      update: {
        ...this,
        updated_at: generateDate,
        created_by: undefined,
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
      reference: "payment_terms",
      reference_id: result.unique_id,
      action: existingData ? "update" : "add",
      created_by: this.created_by,
      version: +newVersion,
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

    return {
      success: true,
      message: "berhasil hapus",
    };
  }
}
