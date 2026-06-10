import { HelperDelete } from "../../helper/HelperDelete";
import { HelperGetFiles, HelperInsertFiles } from "../../helper/HelperFiles";
import cleanObject from "../../libs/CleanObject";
import { DeleteFiles } from "../../libs/DeleteFiles";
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
  files = [];
  type_file = "";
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
    });

    if (!existingData) {
      return false;
    }

    const findFiles = await HelperGetFiles("inspection_item", existingData.unique_id);
    existingData.files = findFiles;

    return existingData;
  }

  async getAll() {
    const get = await model.findMany();

    return get;
  }

  async upsert(tx) {
    let savedFiles = [];
    const generateDate = await GenerateDate();
    const existingData = await this.get();
    const newVersion = await HandleVersion(existingData);
    const { files, type_file, ...data } = this;
    data.version = +newVersion;

    savedFiles = files;

    try {
      if (!existingData) {
        // if (!data.inspection_id) throw new Error(`inspection item error : inspection_id harus di isi`);
        // if (!data.inventory_id) throw new Error(`inspection item error : inventory_id harus di isi`);
        // if (!data.pic_id) throw new Error(`inspection item error : pic harus di isi`);
        // if (!data.condition) throw new Error(`inspection item error : condition harus di isi`);
      }

      if (data.is_deleted) data.is_deleted = JSON.parse(data.is_deleted);

      if (data.is_deleted && existingData) {
        const hapusData = { unique_id: existingData.unique_id, created_by: data.created_by };
        const hapus = await HelperDelete(tx, "inspection_item", hapusData, true);

        if (hapus.success) {
          return {
            success: true,
            message: hapus.message,
          };
        } else {
          throw new Error(`error delete item : ${hapus.message}`);
        }
      }

      if (!data.unique_id) {
        const generateId = await GenerateString();
        data.unique_id = generateId;
      }

      if (!existingData) {
        // inspection
        if (data.inspection_id) {
          const findInspection = await validateEntity(tx, "inspections", data.inspection_id, "INSPECTION");
        }

        // PIC
        if (data.pic_id) {
          const findPic = await validateEntity(tx, "contacts", data.pic_id, "PIC");
        }

        // INVENTORY
        if (data.inventory_id) {
          const findInventory = await validateEntity(tx, "inventories", data.inventory_id, "INVENTORY");
        }
      }

      const result = await tx.inspection_item.upsert({
        where: {
          unique_id: data.unique_id,
        },
        update: {
          ...data,
          updated_at: generateDate,
          created_by: undefined,
        },
        create: {
          ...data,
          created_at: generateDate,
          updated_at: generateDate,
        },
      });

      if (!result) {
        throw new Error(`Failed to upsert  ${result}`);
      }

      // handle file
      await HelperInsertFiles(tx, files, result, "inspection_item", type_file);

      // insert log
      const dataLog = {
        dataLog: data,
        reference: "inspections_item",
        reference_id: result.unique_id,
        action: existingData ? "update" : "add",
        created_by: data.created_by,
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
    } catch (error) {
      if (savedFiles && savedFiles?.length >= 1) {
        for (const filePath of savedFiles) {
          await DeleteFiles(filePath.filename);
        }
      }

      throw new Error(`inspection item error : Failed to upsert  ${error}`);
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
