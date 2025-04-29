import cleanObject from "../../libs/CleanObject";
import { GenerateDate, GenerateString, GenerateUniqueCode } from "../../libs/HandleGenerate";
import { HandleVersion } from "../../libs/HandleVersion";
import InspectionModel from "../../models/maintenances/InspectionModel";
import ps from "../../models/PrismaModel";
import { ServicesPeople } from "../human_capital/People";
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
        inspection_item: {
          include: {
            inventories: {
              include: {
                catalogue: true,
                location: true,
              },
            },
            pic: true,
          },
        },
      },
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
      include: {
        inspection_item: true,
      },
    });

    return {
      current_page: parseInt(page),
      total_page: Math.ceil(totalData / limit), // Gunakan total data
      total_data: totalData, // Total data dari query count
      query: get,
    };
  }

  async upsert() {
    const generateDate = await GenerateDate();
    const existingData = await this.get();
    var { inspection_item, ...dataWithOutInspectionItem } = this;
    const newVersion = await HandleVersion(existingData);
    dataWithOutInspectionItem.version = +newVersion;

    if (!dataWithOutInspectionItem.unique_id) {
      const generateId = await GenerateString();
      dataWithOutInspectionItem.unique_id = generateId;
    }

    if (!dataWithOutInspectionItem.unique_code && !existingData.unique_code) {
      const Ucode = await GenerateUniqueCode("INSPECTION");
      dataWithOutInspectionItem.unique_code = Ucode;
    }

    const upsert = await ps.$transaction(async (tx) => {
      // Upsert inspections
      const result = await tx.inspections.upsert({
        where: { unique_id: dataWithOutInspectionItem.unique_id },
        update: { ...dataWithOutInspectionItem, updated_at: generateDate },
        create: { ...dataWithOutInspectionItem, created_at: generateDate, updated_at: generateDate },
      });

      if (!result) throw new Error(`Failed to upsert ${result}`);

      // Insert log
      const logData = {
        dataLog: this,
        reference: "inspections",
        reference_id: result.unique_id,
        action: existingData ? "update" : "add",
        created_by: this.created_by,
        version: +newVersion,
      };

      const log = await new HandleLog(logData).create(tx.logs);
      if (!log.success) throw new Error(log.message);

      // handle inspection item
      if (inspection_item?.length) {
        for (const e of inspection_item) {
          e.inspection_id = result.unique_id;

          if (!e.pic_id || e.pic_id === "") {
            const create_pic = await this.addPic({ name: e.pic_name }, tx);

            e.pic_id = await create_pic.unique_id;
          }

          delete e.pic_name;

          if (!(await this.addItem(e, tx)).success) {
            throw new Error(`Failed to add inspection item`);
          }
        }
      }
      // handle inspection item end

      const find = await tx.inspections.findUnique({
        where: { unique_id: result.unique_id },
        include: { inspection_item: true },
      });

      return find;
    });

    return {
      success: true,
      message: upsert,
    };
  }

  async addPic(data, tx) {
    const people = await new ServicesPeople(data);

    const find = await people.getGid();

    if (find) {
      return find;
    } else {
      return (await people.upsert(tx)).message;
    }
  }

  async addItem(inspectionItem, tx) {
    try {
      const itemData = {
        ...inspectionItem,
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
