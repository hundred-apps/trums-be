import { GenerateDate, GenerateString, GenerateUniqueCode } from "../../libs/HandleGenerate";
import InspectionModel from "../../models/maintenances/InspectionModel";
import ps from "../../models/PrismaModel";
import { HandleLog } from "../Log";
import { ServicesInspectionItem } from "./InspectionItem";

const model = InspectionModel;

export class ServicesInspection {
  unique_id = "";
  unique_code = "";
  inspection_name = "";
  inspection_date = 0;
  condition = "";
  status = "";
  inspection_item = {};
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
    const existingData = await model.findUnique({
      where: { unique_id: this.unique_id },
      include: {
        inspection_item: true,
      },
    });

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
        inspection_item: true,
      },
    });

    return {
      currentPage: parseInt(page),
      total_page: Math.ceil(totalData / limit), // Gunakan total data
      total_data: totalData, // Total data dari query count
      query: get,
    };
  }

  async upsert() {
    const generateDate = await GenerateDate();
    const existingData = await this.get();
    var { inspection_item, ...dataWithOutInspectionItem } = this;

    if (!existingData || !existingData.unique_code) {
      const Ucode = await GenerateUniqueCode("INSPECTION");
      dataWithOutInspectionItem.unique_code = Ucode;
    }

    const upsert = await ps.$transaction(async (tx) => {
      // insert inspections
      const result = await tx.inspections.upsert({
        where: {
          unique_id: this.unique_id,
        },
        update: {
          ...dataWithOutInspectionItem,
          updated_at: generateDate,
        },
        create: {
          ...dataWithOutInspectionItem,
          created_at: generateDate,
          updated_at: generateDate,
        },
      });

      if (!result) {
        throw new Error(`Failed to upsert ${result}`);
      }

      // insert log
      const dataLog = {
        dataLog: this,
        reference: "inspections",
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

      if (inspection_item || inspection_item?.length >= 1) {
        for (const e of inspection_item) {
          e.inspection_id = result.unique_id;

          const addItemResult = await this.addItem(e, tx);
          if (!addItemResult.success) {
            throw new Error(`Failed to add inspection item: ${addItemResult.message}`);
          }
        }
      }

      return result;
    });

    return {
      success: true,
      message: upsert,
    };
  }

  async addItem(inspectionItem, tx) {
    try {
      const uid = await GenerateString();
      const itemData = {
        ...inspectionItem,
        unique_id: uid,
        created_by: this.created_by,
      };

      const itemService = new ServicesInspectionItem(itemData);
      const insert = await itemService.upsert(tx);

      if (!insert) {
        throw new Error(`Failed to upsert inspection item`);
      }

      return {
        success: true,
        message: "Inspection item added/updated successfully",
      };
    } catch (error) {
      return {
        success: false,
        message: error.message,
      };
    }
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
