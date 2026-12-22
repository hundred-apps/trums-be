import TableConfig from "../../config/TableConfig";
import { GetManyReferenceChecklist } from "../../helper/HelperChecklist";
import { HelperGetFiles, HelperInsertFiles } from "../../helper/HelperFiles";
import cleanObject from "../../libs/CleanObject";
import { DeleteFiles } from "../../libs/DeleteFiles";
import { GenerateDate, generatePricetagCode, GenerateString, GenerateUniqueCode } from "../../libs/HandleGenerate";
import { HandleVersion } from "../../libs/HandleVersion";
import { validateEntity } from "../../libs/ValidityEntity";
import ChecklistModel from "../../models/ChecklistModel";
import InspectionModel from "../../models/maintenances/InspectionModel";
import { withTransaction } from "../../models/PrismaModel";
import { ServiceChecklist } from "../Checklist";
import { ServicesPeople } from "../human_capital/People";
import { HandleLog } from "../Log";
import { ServicesInspectionItem } from "./InspectionItem";

const model = InspectionModel;
const config = TableConfig["inspections"];

export class ServicesInspection {
  unique_id = "";
  unique_code = "";
  inspection_name = "";
  inspection_date = 0;
  inventory_id = "";
  inventory_version = 0;
  responsible_id = "";
  responsible_version = 0;
  condition = "";
  status = "";
  inspection_item = [];
  checklist = [];
  files = [];
  type_file = "";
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

    const findFiles = await HelperGetFiles("inspections", existingData.unique_id);
    existingData.files = findFiles;

    if (existingData.inspection_item && existingData.inspection_item.length > 0) {
      for (const item of existingData.inspection_item) {
        const findItemFiles = await HelperGetFiles("inspection_item", item.unique_id);
        item.files = findItemFiles;
      }
    }

    await GetManyReferenceChecklist("inspections", existingData);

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

    if (get && get.length > 0) {
      for (const item of get) {
        await GetManyReferenceChecklist("inspections", item);
        const findFiles = await HelperGetFiles("inspections", item.unique_id);
        item.files = findFiles;

        if (item.inspection_item && item.inspection_item.length > 0) {
          for (const item of item.inspection_item) {
            const findItemFiles = await HelperGetFiles("inspection_item", item.unique_id);
            item.files = findItemFiles;
          }
        }
      }
    }

    return {
      current_page: parseInt(page),
      total_page: Math.ceil(totalData / limit), // Gunakan total data
      total_data: totalData, // Total data dari query count
      query: get,
    };
  }

  async upsert(transaction) {
    let savedFiles = [];

    try {
      const generateDate = await GenerateDate();
      const existingData = await this.get();
      var { inspection_item, checklist, files, type_file, ...dataWithOutInspectionItem } = this;
      const newVersion = await HandleVersion(existingData);
      dataWithOutInspectionItem.version = +newVersion;

      if (dataWithOutInspectionItem.inspection_date)
        dataWithOutInspectionItem.inspection_date = +dataWithOutInspectionItem.inspection_date;
      if (dataWithOutInspectionItem.inventory_version)
        dataWithOutInspectionItem.inventory_version = +dataWithOutInspectionItem.inventory_version;
      if (dataWithOutInspectionItem.responsible_version)
        dataWithOutInspectionItem.responsible_version = +dataWithOutInspectionItem.responsible_version;

      if (!dataWithOutInspectionItem.unique_id) {
        const generateId = await GenerateString();
        dataWithOutInspectionItem.unique_id = generateId;
      }

      savedFiles = files;

      const upsert = await withTransaction(transaction, async (tx) => {
        if (!existingData) {
          if (dataWithOutInspectionItem.inventory_id) {
            const findInven = await validateEntity(
              tx,
              "inventories",
              dataWithOutInspectionItem.inventory_id,
              "inventory",
            );

            dataWithOutInspectionItem.inventory_version =
              +dataWithOutInspectionItem.inventory_version ?? findInven.version;
          }

          if (dataWithOutInspectionItem.responsible_id) {
            const findResp = await validateEntity(
              tx,
              "contacts",
              dataWithOutInspectionItem.responsible_id,
              "responsible",
            );

            dataWithOutInspectionItem.inventory_version =
              +dataWithOutInspectionItem.inventory_version ?? findResp.version;
          }
        }

        if (!dataWithOutInspectionItem.unique_code && !existingData.unique_code) {
          const Ucode = await generatePricetagCode(tx.inspections, `INSPECTION/TMP`.toUpperCase());
          dataWithOutInspectionItem.unique_code = Ucode;
        }

        // Upsert inspections
        const result = await tx.inspections.upsert({
          where: { unique_id: dataWithOutInspectionItem.unique_id },
          update: { ...dataWithOutInspectionItem, updated_at: generateDate, created_by: undefined },
          create: { ...dataWithOutInspectionItem, created_at: generateDate, updated_at: generateDate },
        });

        if (!result) throw new Error(`Failed to upsert ${result}`);

        // handle file
        await HelperInsertFiles(tx, files, result, "inspections", type_file);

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
        if (inspection_item && inspection_item?.length > 0) {
          for (const e of inspection_item) {
            e.inspection_id = result.unique_id;
            e.created_by = this.created_by;

            if (!e.pic_id || e.pic_id === "") {
              if (e.pic_name) {
                const create_pic = await this.addPic({ name: e.pic_name }, tx);

                e.pic_id = await create_pic.unique_id;
              }
            }

            delete e.pic_name;

            const itemService = new ServicesInspectionItem(e);

            const insert = await itemService.upsert(tx);
          }
        }
        // handle inspection item end

        // handle checklist
        if (checklist && checklist?.length > 0) {
          for (const e of checklist) {
            e.reference = "inspections";
            e.reference_id = result.unique_id;
            e.created_by = this.created_by;

            const ChecklistServ = new ServiceChecklist(e);
            const insert = await ChecklistServ.upsert(tx);
          }
        }
        // handle checklist end

        const find = await tx.inspections.findUnique({
          where: { unique_id: result.unique_id },
          include: config.includes,
        });

        return find;
      });

      return {
        success: true,
        message: upsert,
      };
    } catch (error) {
      if (savedFiles && savedFiles?.length >= 1) {
        for (const filePath of savedFiles) {
          await DeleteFiles(filePath.filename);
        }
      }

      throw new Error(`inspection error : Failed to upsert  ${error.message}`);
    }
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
