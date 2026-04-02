import cleanObject from "../../libs/CleanObject";
import { GenerateDate, GenerateString } from "../../libs/HandleGenerate";
import { HandleVersion } from "../../libs/HandleVersion";
import { validateEntity } from "../../libs/ValidityEntity";
import InspectionItemModel from "../../models/maintenances/InspectionItemModel";
import ps from "../../models/PrismaModel";
import { HandleLog } from "../Log";

const model = InspectionItemModel;

export class ServicesInspectionItem {
  unique_id = "";
  inspection_id = "";
  inventory_id = "";
  pic_id = "";
  pic_name = "";
  condition = "";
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
    });

    return !existingData ? false : existingData;
  }

  async getAll() {
    const get = await model.findMany();

    return get;
  }

  async upsert(tx) {
    const generateDate = await GenerateDate();
    const existingData = await this.get();
    const newVersion = await HandleVersion(existingData);
    this.version = +newVersion;

    if (!existingData) {
      // if (!this.inspection_id) throw new Error(`inspection item error : inspection_id harus di isi`);
      // if (!this.inventory_id) throw new Error(`inspection item error : inventory_id harus di isi`);
      // if (!this.pic_id) throw new Error(`inspection item error : pic harus di isi`);
      // if (!this.condition) throw new Error(`inspection item error : condition harus di isi`);
    }

    if (!this.unique_id) {
      const generateId = await GenerateString();
      this.unique_id = generateId;
    }

    if (!existingData) {
      // inspection
      if (this.inspection_id) {
        const findInspection = await validateEntity(tx, "inspections", this.inspection_id, "INSPECTION");
      }

      // PIC
      if (this.pic_id) {
        const findPic = await validateEntity(tx, "contacts", this.pic_id, "PIC");
      }

      // INVENTORY
      if (this.inventory_id) {
        const findInventory = await validateEntity(tx, "inventories", this.inventory_id, "INVENTORY");
      }
    }

    const result = await tx.inspection_item.upsert({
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
      reference: "inspections_item",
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
