import TableConfig from "../../config/TableConfig";
import { HelperCatalogue } from "../../helper/HelperCatalogues";
import { GetManyReferenceChecklist } from "../../helper/HelperChecklist";
import { HelperGetFiles, HelperInsertFiles } from "../../helper/HelperFiles";
import cleanObject from "../../libs/CleanObject";
import { DeleteFiles } from "../../libs/DeleteFiles";
import { GenerateDate, generatePricetagCode, GenerateString, GenerateUniqueCode } from "../../libs/HandleGenerate";
import { HandleVersion } from "../../libs/HandleVersion";
import { validateEntity } from "../../libs/ValidityEntity";
import MaintenancesModel from "../../models/maintenances/Maintenances";
import { withTransaction } from "../../models/PrismaModel";
import { ServiceChecklist } from "../Checklist";
import { HandleLog } from "../Log";
import { ServicesInspectionItem } from "./InspectionItem";
import { ServiceMaintenanceItem } from "./MaintenanceItem";
import { ServiceMaintenanceJobs } from "./MaintenanceJobs";

const model = MaintenancesModel;
const config = TableConfig["maintenances"];

export class ServicesMaintenances {
  unique_id = "";
  unique_code = "";
  inspection_item_id = "";
  maintenance_date = 0;
  team_id = "";
  responsible_id = "";
  duration = "";
  start_date = 0;
  end_date = 0;
  is_repeate = false;
  repeate_unit = "";
  repeate_value = 0;
  priority = "";
  status = "";
  type = "";
  location_id = "";
  location_version = 0;
  inventory_id = "";
  inventory_version = 0;
  note = "";
  maintenance_items = [];
  maintenance_jobs = [];
  checklist = [];
  files = [];
  type_file = "";
  version = 0;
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

    await GetManyReferenceChecklist("maintenances", existingData);

    const findFiles = await HelperGetFiles("maintenances", existingData.unique_id);
    existingData.files = findFiles;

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
        await GetManyReferenceChecklist("maintenances", item);

        const findFiles = await HelperGetFiles("maintenances", item.unique_id);
        item.files = findFiles;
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
      const newVersion = await HandleVersion(existingData);
      const { maintenance_items, maintenance_jobs, checklist, files, type_file, ...dataMaintenances } = await this;
      dataMaintenances.version = +newVersion;
      savedFiles = files;

      if (dataMaintenances.maintenance_date) dataMaintenances.maintenance_date = +dataMaintenances.maintenance_date;
      if (dataMaintenances.start_date) dataMaintenances.start_date = +dataMaintenances.start_date;
      if (dataMaintenances.end_date) dataMaintenances.end_date = +dataMaintenances.end_date;
      if (dataMaintenances.repeate_value) dataMaintenances.repeate_value = +dataMaintenances.repeate_value;
      if (dataMaintenances.location_version) dataMaintenances.location_version = +dataMaintenances.location_version;
      if (dataMaintenances.inventory_version) dataMaintenances.inventory_version = +dataMaintenances.inventory_version;
      if (dataMaintenances.is_repeate) dataMaintenances.is_repeate = JSON.parse(dataMaintenances.is_repeate);

      if (!dataMaintenances.unique_id) {
        const uid = await GenerateString();
        dataMaintenances.unique_id = uid;
      }

      const upsert = await withTransaction(transaction, async (tx) => {
        if (!existingData) {
          // handle inspection item
          if (dataMaintenances.inspection_item_id) {
            const cekInspectionItem = await validateEntity(
              tx,
              "inspection_item",
              dataMaintenances.inspection_item_id,
              "inspection_item_id",
            );
          }

          // handle responsible (contacts)
          if (dataMaintenances.responsible_id) {
            const cekResponsible = await validateEntity(tx, "contacts", dataMaintenances.responsible_id, "responsible");
          }

          // handle inventory
          if (dataMaintenances.inventory_id) {
            const cekInventories = await validateEntity(tx, "inventories", dataMaintenances.inventory_id, "inventory");
            if (cekInventories) {
              dataMaintenances.inventory_version = dataMaintenances.inventory_version
                ? dataMaintenances.inventory_version
                : cekInventories.version;
            }
          }

          if (dataMaintenances.team_id) {
            const cekResponsible = await validateEntity(
              tx,
              "maintenance_team",
              dataMaintenances.team_id,
              "maintenance team",
            );
          }
        }

        if (!dataMaintenances.unique_code && !existingData.unique_code) {
          const Ucode = await generatePricetagCode(tx.maintenances, `MAINTENANCE/TMP`.toUpperCase());
          dataMaintenances.unique_code = Ucode;
        }

        // handle location
        const dataLocation = {
          catalogue_id: dataMaintenances.location_id ?? "",
          catalogue_name: dataMaintenances.location_name ?? "",
          created_by: dataMaintenances.created_by,
        };

        const upsertLocation = await HelperCatalogue(tx, dataLocation, "place");
        if (upsertLocation) {
          dataMaintenances.location_id = dataMaintenances.location_id
            ? dataMaintenances.location_id
            : await upsertLocation.unique_id;
          dataMaintenances.location_version = dataMaintenances.location_version
            ? dataMaintenances.location_version
            : await upsertLocation.version;
        }

        delete dataMaintenances.location_name;

        // upsert
        const result = await tx.maintenances.upsert({
          where: {
            unique_id: dataMaintenances.unique_id,
          },
          update: {
            ...dataMaintenances,
            updated_at: generateDate,
            created_by: undefined,
          },
          create: {
            ...dataMaintenances,
            created_at: generateDate,
            updated_at: generateDate,
          },
        });

        if (!result) {
          throw new Error(`Failed to upsert  ${result}`);
        }

        // handle file
        await HelperInsertFiles(tx, files, result, "maintenances", type_file);

        // handle maintenance item
        if (maintenance_items?.length > 0) {
          for (const element of maintenance_items) {
            element.maintenance_id = result.unique_id;
            element.maintenance_version = result.version;
            element.created_by = dataMaintenances.created_by;

            const item = new ServiceMaintenanceItem(element);
            await item.upsert(tx);
          }
        }

        // handle maintenance jobs
        if (maintenance_jobs?.length > 0) {
          for (const element of maintenance_jobs) {
            element.maintenance_id = result.unique_id;
            element.maintenance_version = result.version;
            element.created_by = dataMaintenances.created_by;

            const jobs = new ServiceMaintenanceJobs(element);
            await jobs.upsert(tx);
          }
        }

        // handle checklist
        if (checklist && checklist?.length > 0) {
          for (const e of checklist) {
            e.reference = "maintenances";
            e.reference_id = result.unique_id;
            e.created_by = this.created_by;

            const ChecklistServ = new ServiceChecklist(e);
            const insert = await ChecklistServ.upsert(tx);
          }
        }
        // handle checklist end

        // insert log
        const dataLog = {
          dataLog: dataMaintenances,
          reference: "maintenances",
          reference_id: result.unique_id,
          action: existingData ? "update" : "add",
          created_by: dataMaintenances.created_by,
          version: +newVersion,
        };

        const log = await new HandleLog(dataLog);

        const insertLog = await log.create(tx.logs);
        if (!insertLog.success) {
          throw new Error(insertLog.message);
        }

        return await tx.maintenances.findUnique({
          where: { unique_id: result.unique_id },
          include: config.includes,
        });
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

      throw new Error(`maintenance error : Failed to upsert  ${error.message}`);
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
