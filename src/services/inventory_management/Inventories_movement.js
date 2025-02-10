import { GenerateDate, GenerateString, GenerateUniqueCode } from "../../libs/HandleGenerate";
import InventoriyMovementModel from "../../models/inventory_management/InventoriesMovementModel";
import ps from "../../models/PrismaModel";
import { HandleLog } from "../Log";

const model = InventoriyMovementModel;

export class ServicesInventoryMovement {
  unique_id = "";
  unique_code = "";
  type = ""; //enum
  reference = ""; //enum
  reference_id = "";
  from = "";
  from_name = "";
  from_version = "";
  to = "";
  to_name = "";
  to_version = "";
  status = ""; //enum
  address_id = "";
  address_version = "";
  delivery_id = "";
  schedule_date = "";
  source_document = "";
  created_by = "";

  constructor(data) {
    if (data !== null && data !== undefined) {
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

  async upsert() {
    const generateDate = await GenerateDate();
    const existingData = await this.get();

    if (!this.unique_id) {
      const generateId = await GenerateString();
      this.unique_id = generateId;
    }

    if (!this.unique_code && !existingData.unique_code) {
      const Ucode = await GenerateUniqueCode("INVENTORY MOVEMENT");
      this.unique_code = Ucode;
    }

    const upsert = await ps.$transaction(async (tx) => {
      // insert invetories
      const result = await tx.inventory_movement.upsert({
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
        reference: "inventory_movement",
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
