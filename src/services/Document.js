import { GenerateDate, generatePricetagCode, GenerateString, GenerateUniqueCode } from "../libs/HandleGenerate";
import { HandleVersion } from "../libs/HandleVersion";
import { ValidateEnum } from "../libs/ValidateEnum";
import { validateEntity } from "../libs/ValidityEntity";
import DocumentModel from "../models/DocumentModel";
import ps from "../models/PrismaModel";
import { HandleLog } from "./Log";

const model = DocumentModel;

export class ServicesDocument {
  unique_id = "";
  unique_code = "";
  reference = "";
  reference_id = "";
  created_at = 0;
  created_by = "";
  updated_at = 0;

  constructor(data) {
    if (data !== null && data !== undefined) {
      this.#set(data);
    }
  }

  #set(data) {
    Object.keys(this).forEach((key) => {
      if (!(key in data)) {
        delete this[key];
      }
    });
    Object.assign(this, data);
  }

  async get() {
    if (!this.unique_id) return false;
    const existingData = await model.findUnique({
      where: { unique_id: this.unique_id },
      include: { people: true },
    });
    return !existingData ? false : existingData;
  }

  async getAll() {
    const { page, limit, filter } = await this;
    const skip = (page - 1) * limit;
    const totalData = await model.count({ where: filter });
    const get = await model.findMany({
      where: filter,
      skip: parseInt(skip),
      take: parseInt(limit),
      include: { people: true },
    });
    return {
      currentPage: parseInt(page),
      total_page: Math.ceil(totalData / limit),
      total_data: totalData,
      query: get,
    };
  }

  async upsert(tx) {
    const generateDate = await GenerateDate();
    const existingData = await this.get();
    const newVersion = await HandleVersion(existingData);
    this.version = +newVersion;

    const ref = ["po", "so", "do", "rr", "invoice", "bill", "scm_memo", "inquiry"];

    const enums = await ValidateEnum(this.reference, ref);

    if (!existingData) {
      if (!this.reference) throw new Error("reference is required");

      if (this.reference === "po") {
        const find = await validateEntity(tx, "purchase_order", this.reference_id, "po");
      } else if (this.reference === "so") {
        const find = await validateEntity(tx, "purchase_order", this.reference_id, "so");
      } else if (this.reference === "invoice") {
        const find = await validateEntity(tx, "invoices", this.reference_id, "invoice");
      } else if (this.reference === "inquiry") {
        const find = await validateEntity(tx, "inquiries", this.reference_id, "inquiry");
      } else if (this.reference === "bill") {
        const find = await validateEntity(tx, "bills", this.reference_id, "bill");
      } else if (this.reference === "do") {
        const find = await validateEntity(tx, "inventory_movement", this.reference_id, "do");
      }
    }

    // cek Documents
    const findDocuments = await tx.documents.findFirst({
      where: {
        reference: this?.reference,
        reference_id: this?.reference_id,
      },
    });

    if (findDocuments) {
      return { success: true, message: findDocuments, create_catalogue: false };
    }

    if (!this.unique_id) {
      const generateId = await GenerateString();
      this.unique_id = generateId;
    }

    if (!this.unique_code && !existingData.unique_code) {
      const Ucode = await generatePricetagCode(tx.documents, `${this.reference}/TMP`.toUpperCase());
      this.unique_code = Ucode;
    }

    const result = await tx.documents.upsert({
      where: { unique_id: this.unique_id },
      update: { ...this, updated_at: generateDate, created_by: undefined },
      create: { ...this, created_at: generateDate, updated_at: generateDate },
    });

    if (!result) throw new Error(`Failed to upsert result`);

    const dataLog = {
      dataLog: this,
      reference: "documents",
      reference_id: result.unique_id,
      action: existingData ? "update" : "add",
      created_by: this.created_by,
      version: +newVersion,
    };

    const log = await new HandleLog(dataLog);
    const insertLog = await log.create(tx.logs);
    if (!insertLog.success) throw new Error(insertLog.message);

    return { success: true, message: result, create_catalogue: true };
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
