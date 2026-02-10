import TableConfig from "../../config/TableConfig";
import cleanObject from "../../libs/CleanObject";
import { GenerateDate, generatePricetagCode, GenerateString, GenerateUniqueCode } from "../../libs/HandleGenerate";
import { HandleVersion } from "../../libs/HandleVersion";
import MaintenanceJobsModel from "../../models/maintenances/MaintenanceJobsModel";
import { CatalogueExample } from "../Catalogues";
import { HandleLog } from "../Log";

const model = MaintenanceJobsModel;
const config = TableConfig["maintenance_jobs"];

const status = {
  pending: "pending",
  progress: "progress",
  done: "done",
};
export class ServiceMaintenanceJobs {
  unique_id = "";
  unique_code = "";
  maintenance_id = "";
  maintenance_version = 0;
  name = "";
  status = status.pending;
  pic_id = "";
  is_team = false;
  team_id = "";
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
        delete this[key];
      }
    });
    Object.assign(this, data);
  }

  async get() {
    if (!this.unique_id) return false;
    const existingData = await model.findUnique({
      where: { unique_id: this.unique_id },
      include: config.includes,
    });
    return !existingData ? false : existingData;
  }

  async getAll() {
    const { page, limit, filter } = await this;
    const skip = (page - 1) * limit;
    const totalData = await model.count({ where: filter });
    const get = await model.findMany({
      where: filter,
      skip: parseInt(skip),
      take: parseInt(limit),
      include: config.includes,
    });
    return {
      currentPage: parseInt(page),
      total_page: Math.ceil(totalData / limit),
      total_data: totalData,
      query: get,
    };
  }

  async upsert(tx) {
    const generateDate = await GenerateDate();
    const existingData = await this.get();
    const newVersion = await HandleVersion(existingData);
    this.version = +newVersion;

    if (!this.unique_id) {
      const generateId = await GenerateString();
      this.unique_id = generateId;
    }

    if (!this.unique_code && !existingData.unique_code) {
      const Ucode = await generatePricetagCode(tx.maintenance_jobs, `MAINTENANCE_JOBS/TMP`.toUpperCase());
      this.unique_code = Ucode;
    }

    // handle maintenance
    if (this.maintenance_id) {
      const findMaintenance = await tx.maintenances.findUnique({
        where: { unique_id: this.maintenance_id },
      });

      if (!findMaintenance) throw new Error("maintenance jobs error : maintenance not found");
      this.maintenance_version = this.maintenance_version ? +this.maintenance_version : +findMaintenance.version;
    }

    // handle pic
    if (this.pic_id) {
      const findPeople = await tx.people.findUnique({
        where: { unique_id: this.pic_id },
      });

      if (!findPeople) throw new Error("maintenance jobs error : pic not found");
    }

    // handle team
    if (this.is_team) {
      const findTeam = await tx.maintenance_team.findUnique({
        where: { unique_id: this.team_id },
      });

      if (!findTeam) throw new Error("maintenance jobs error : team not found");
    } else {
      if (this.team_id) delete this.team_id;
    }

    const result = await tx.maintenance_jobs.upsert({
      where: { unique_id: this.unique_id },
      update: { ...this, updated_at: generateDate },
      create: { ...this, created_at: generateDate, updated_at: generateDate },
    });
    if (!result) throw new Error(`Failed to upsert result`);

    const dataLog = {
      dataLog: this,
      reference: "maintenance_jobs",
      reference_id: result.unique_id,
      action: existingData ? "update" : "add",
      created_by: this.created_by,
      version: +newVersion,
    };
    const log = await new HandleLog(dataLog);
    const insertLog = await log.create(tx.logs);
    if (!insertLog.success) throw new Error(insertLog.message);

    return { success: true, message: result };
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
    if (!find) return { success: false, message: "data tidak ditemukan" };
    const hapus = await model.delete({ where: { unique_id: this.unique_id } });
    return { success: true, message: "berhasil hapus" };
  }
}
