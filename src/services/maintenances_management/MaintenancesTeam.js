import TableConfig from "../../config/TableConfig";
import cleanObject from "../../libs/CleanObject";
import { GenerateDate, GenerateString } from "../../libs/HandleGenerate";
import { HandleVersion } from "../../libs/HandleVersion";
import MaintenancesModel from "../../models/maintenances/Maintenances";
import MaintenanceTeamModel from "../../models/maintenances/MaintenanceTeamModel";
import { withTransaction } from "../../models/PrismaModel";
import { HandleLog } from "../Log";
import { ServicesMaintenancesTeamMember } from "./MaintenancesTeamMember";

const model = MaintenanceTeamModel;
const config = TableConfig["maintenance_team"];

export class ServicesMaintenancesTeam {
  unique_id = "";
  name = "";
  note = "";
  created_by = "";
  member = [];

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
    const get = await model.findMany({
      include: config.includes,
    });

    return get;
  }

  async upsert(transaction) {
    const generateDate = await GenerateDate();
    const existingData = await this.get();
    const newVersion = await HandleVersion(existingData);
    const { member, ...dataTeam } = await this;
    dataTeam.version = +newVersion;

    if (!dataTeam.unique_id) {
      const generateId = await GenerateString();
      dataTeam.unique_id = generateId;
    }

    const upsert = await withTransaction(transaction, async (tx) => {
      // upsert
      const result = await tx.maintenance_team.upsert({
        where: {
          unique_id: dataTeam.unique_id,
        },
        update: {
          ...dataTeam,
          updated_at: generateDate,
          created_by: undefined,
        },
        create: {
          ...dataTeam,
          created_at: generateDate,
          updated_at: generateDate,
        },
      });

      if (!result) {
        throw new Error(`Failed to upsert  ${result}`);
      }

      if (member?.length >= 1) {
        for (const element of member) {
          element.team_id = result.unique_id;
          element.created_by = dataTeam.created_by;
          await new ServicesMaintenancesTeamMember(element).upsert(tx);
        }
      }

      // insert log
      const dataLog = {
        dataLog: dataTeam,
        reference: "maintenances_team",
        reference_id: result.unique_id,
        action: existingData ? "update" : "add",
        created_by: dataTeam.created_by,
        version: +newVersion,
      };

      const log = await new HandleLog(dataLog);

      const insertLog = await log.create(tx.logs);

      if (!insertLog.success) {
        throw new Error(insertLog.message);
      }

      return await tx.maintenance_team.findUnique({
        where: { unique_id: result.unique_id },
        include: { maintenance_team_member: true },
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
