import TableConfig from "../../config/TableConfig";
import cleanObject from "../../libs/CleanObject";
import { GenerateDate, generatePricetagCode, GenerateString, GenerateUniqueCode } from "../../libs/HandleGenerate";
import { HandleVersion } from "../../libs/HandleVersion";
import MaintenancesModel from "../../models/maintenances/Maintenances";
import ps from "../../models/PrismaModel";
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
  responsible_id = 0;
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
  maintenances_item = [];
  maintenances_jobs = [];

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

  async upsert() {
    const generateDate = await GenerateDate();
    const existingData = await this.get();
    const newVersion = await HandleVersion(existingData);
    const { maintenance_items, maintenance_jobs, ...dataMaintenances } = await this;
    dataMaintenances.version = +newVersion;

    if (!dataMaintenances.unique_id) {
      const uid = await GenerateString();
      dataMaintenances.unique_id = uid;
    }

    // handle inspection item
    if (this.inspection_item_id) {
      const findInspection = await new ServicesInspectionItem({
        unique_id: this.inspection_item_id,
      }).get();

      if (!findInspection) throw new Error("maintenance error : inspection item not found");
    }

    const upsert = await ps.$transaction(async (tx) => {
      if (!dataMaintenances.unique_code && !existingData.unique_code) {
        const Ucode = await generatePricetagCode(tx.maintenances, `MAINTENANCE/TMP`.toUpperCase());
        dataMaintenances.unique_code = Ucode;
      }

      // handle location
      if (dataMaintenances.location_id) {
        const findLocation = await tx.catalogues.findUnique({
          where: { unique_id: dataMaintenances.location_id },
        });

        if (!findLocation) throw new Error("maintenance error : location not found");

        dataMaintenances.location_version =
          dataMaintenances.location_version && dataMaintenances.location_version <= 0
            ? +dataMaintenances.location_version
            : +findLocation.version;
      }

      // handle inventory
      if (dataMaintenances.inventory_id) {
        const findInventory = await tx.inventories.findUnique({
          where: { unique_id: dataMaintenances.inventory_id },
        });

        if (!findInventory) throw new Error("maintenance error : inventory not found");

        dataMaintenances.inventory_version =
          dataMaintenances.inventory_version && dataMaintenances.inventory_version <= 0
            ? +dataMaintenances.inventory_version
            : +findInventory.version;
      }

      // handle team
      if (dataMaintenances.team_id) {
        const findTeam = await tx.maintenance_team.findUnique({
          where: { unique_id: dataMaintenances.team_id },
        });

        if (!findTeam) throw new Error("maintenance error : team not found");
      }

      // upsert
      const result = await tx.maintenances.upsert({
        where: {
          unique_id: dataMaintenances.unique_id,
        },
        update: {
          ...dataMaintenances,
          updated_at: generateDate,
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
