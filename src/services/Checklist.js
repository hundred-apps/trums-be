import TableConfig from "../config/TableConfig";
import { GetReferenceChecklist } from "../helper/HelperChecklist";
import cleanObject from "../libs/CleanObject";
import { GenerateDate, GenerateString } from "../libs/HandleGenerate";
import { HandleVersion } from "../libs/HandleVersion";
import { validateEntity } from "../libs/ValidityEntity";
import ChecklistModel from "../models/ChecklistModel";
import { HandleLog } from "./Log";

const model = ChecklistModel;
const config = TableConfig["checklist"];

export class ServiceChecklist {
  unique_id = "";
  reference = "";
  reference_id = "";
  reference_version = 0;
  checklist_id = "";
  checklist_version = 0;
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

    if (!existingData) {
      return false;
    }

    await GetReferenceChecklist(existingData, existingData.reference);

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
      include: config.includes,
    });

    for (const item of get) {
      await GetReferenceChecklist(item, item.reference);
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

    if (!existingData) {
      if (this.reference) {
        if (!this.reference_id) {
          throw new Error("reference_id is required");
        }

        const ref = ["inspections", "maintenances", "inventories"];

        if (!ref.includes(this.reference)) {
          throw new Error("reference tidak valid");
        } else {
          const findRef = await validateEntity(tx, this.reference, this.reference_id, this.reference);
          this.reference_version = this.reference_version ? +this.reference_version : findRef.version;
        }
      }

      if (this.checklist_id) {
        const findMaintenanceChecklist = await validateEntity(
          tx,
          "maintenance_checklist",
          this.checklist_id,
          "maintenance checklist",
        );
        this.checklist_version = this.checklist_version ? +this.checklist_version : findMaintenanceChecklist.version;
      }
    }

    if (!this.unique_id) {
      const uid = await GenerateString();
      this.unique_id = uid;
    }

    // upsert
    const result = await tx.checklist.upsert({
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

    if (!result) throw new Error(`Failed to upsert  ${result}`);

    // insert log
    const dataLog = {
      dataLog: this,
      reference: "checklist",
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
