import TableConfig from "../../config/TableConfig";
import cleanObject from "../../libs/CleanObject";
import { GenerateDate, GenerateString } from "../../libs/HandleGenerate";
import { HandleVersion } from "../../libs/HandleVersion";
import { validateEntity } from "../../libs/ValidityEntity";
import CanvassingItemVendorSummeryModel from "../../models/scm/CanvassingItemVendorSummery";
import { HandleLog } from "../Log";

const model = CanvassingItemVendorSummeryModel;
const config = TableConfig["canvassing_item_vendor_summery"];

export class ServiceCanvassingItemVendorSummery {
  unique_id = "";
  canvassing_id = "";
  canvassing_version = 0;
  vendor_id = "";
  vendor_version = 0;
  note = "";
  discount_unit = "";
  discount_value = 0;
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
      where: { unique_id: this.unique_id },
      include: config.includes,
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
      include: config.includes,
    });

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

    if (!existingData) {
      if (!this.vendor_id) throw new Error("canvasing item vendor summery error : vendor_id is required");
      if (!this.canvassing_id) throw new Error("canvasing item vendor summery error : canvassing_id is required");
    }

    if (!this.unique_id) {
      const uid = await GenerateString();
      this.unique_id = uid;
    }

    if (this.discount_value) this.discount_value = +this.discount_value;

    if (!existingData) {
      // handle canvassing
      if (this.canvassing_id) {
        const FindCavassing = await validateEntity(tx, "canvassing", this.canvassing_id, "canvassing");
        this.canvassing_version = this.canvassing_version ? +this.canvassing_version : FindCavassing.version;
      }

      // handle vendot (contact)
      if (this.vendor_id) {
        const findCanvassingVendor = await validateEntity(tx, "contacts", this.vendor_id, "vendor (contacts) ");
        this.vendor_version = this.vendor_version ? +this.vendor_version : findCanvassingVendor.version;
      }
    }

    // upsert
    const result = await tx.canvasing_item_vendor_summery.upsert({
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
      include: config.includes,
    });

    if (!result) {
      throw new Error(`Failed to upsert  ${result}`);
    }

    // insert log
    const dataLog = {
      dataLog: this,
      reference: "canvasing_item_vendor_summery",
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
